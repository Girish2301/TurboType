
import json
import random
import asyncio
from channels.generic.websocket import AsyncWebsocketConsumer
from django.utils import timezone
from channels.db import database_sync_to_async

# Store room state
ROOMS = {}  # Format: {room_code: {'status': 'waiting'|'countdown'|'racing', 'users': {}, 'text': '', 'start_time': None}}

class RoomConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.room_code = self.scope['url_route']['kwargs']['room_code']
        self.room_group_name = f"room_{self.room_code}"
        self.user_id = f"user_{id(self)}"
        
        # Join room group
        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )
        
        # Create room if it doesn't exist
        if self.room_code not in ROOMS:
            await self.initialize_room()
        
        # Add user to the room
        ROOMS[self.room_code]['users'][self.user_id] = {
            'username': f"Player {len(ROOMS[self.room_code]['users']) + 1}",
            'progress': 0,
            'wpm': 0,
            'accuracy': 0,
            'finished': False,
            'connected': True
        }
        
        await self.accept()
        
        # Send room status and HTML to the new user
        await self.send_room_update()
        
        # Send user joined notification to everyone
        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'user_update',
                'event': 'joined',
                'user_id': self.user_id,
                'username': ROOMS[self.room_code]['users'][self.user_id]['username']
            }
        )

    @database_sync_to_async
    def initialize_room(self):
        """Initialize a new room with a random text"""
        from base.views import PRACTICE_TEXTS
        ROOMS[self.room_code] = {
            'status': 'waiting',
            'users': {},
            'text': random.choice(PRACTICE_TEXTS),
            'start_time': None
        }

    async def disconnect(self, close_code):
        # Mark user as disconnected
        if self.room_code in ROOMS and self.user_id in ROOMS[self.room_code]['users']:
            ROOMS[self.room_code]['users'][self.user_id]['connected'] = False
            
            # Clean up room if empty
            connected_users = sum(1 for user in ROOMS[self.room_code]['users'].values() if user['connected'])
            if connected_users == 0:
                ROOMS.pop(self.room_code, None)
            else:
                # Notify others about disconnection
                await self.channel_layer.group_send(
                    self.room_group_name,
                    {
                        'type': 'user_update',
                        'event': 'left',
                        'user_id': self.user_id,
                        'username': ROOMS[self.room_code]['users'][self.user_id]['username']
                    }
                )
        
        # Leave room group
        await self.channel_layer.group_discard(
            self.room_group_name,
            self.channel_name
        )

    async def receive(self, text_data):
        data = json.loads(text_data)
        message_type = data.get('type')
        
        if message_type == 'username_change':
            username = data.get('username', f"Player {len(ROOMS[self.room_code]['users'])}")
            ROOMS[self.room_code]['users'][self.user_id]['username'] = username
            await self.send_room_update()
            
        elif message_type == 'start_game':
            if ROOMS[self.room_code]['status'] == 'waiting':
                ROOMS[self.room_code]['status'] = 'countdown'
                
                # Start countdown
                await self.channel_layer.group_send(
                    self.room_group_name,
                    {
                        'type': 'game_update',
                        'event': 'countdown_started'
                    }
                )
                
                # Countdown from 5 to 1
                for i in range(5, 0, -1):
                    await self.channel_layer.group_send(
                        self.room_group_name,
                        {
                            'type': 'game_update',
                            'event': 'countdown',
                            'count': i
                        }
                    )
                    await asyncio.sleep(1)
                
                # Start the race
                ROOMS[self.room_code]['status'] = 'racing'
                ROOMS[self.room_code]['start_time'] = timezone.now().timestamp()
                
                # Generate character spans for the text
                text = ROOMS[self.room_code]['text']
                character_spans = ''.join([
                    f'<span id="char-{i}" data-index="{i}" class="char">{char}</span>'
                    for i, char in enumerate(text)
                ])
                
                await self.channel_layer.group_send(
                    self.room_group_name,
                    {
                        'type': 'game_update',
                        'event': 'race_started',
                        'text': text,
                        'character_spans': character_spans
                    }
                )
                
                # End the race after 1 minute
                asyncio.create_task(self.end_race_after_timeout())
                
        elif message_type == 'typing_progress':
            if self.room_code in ROOMS and ROOMS[self.room_code]['status'] == 'racing':
                progress = data.get('progress', 0)
                wpm = data.get('wpm', 0)
                accuracy = data.get('accuracy', 0)
                finished = data.get('finished', False)
                current_position = data.get('position', 0)
                
                ROOMS[self.room_code]['users'][self.user_id]['progress'] = progress
                ROOMS[self.room_code]['users'][self.user_id]['wpm'] = wpm
                ROOMS[self.room_code]['users'][self.user_id]['accuracy'] = accuracy
                ROOMS[self.room_code]['users'][self.user_id]['finished'] = finished
                
                # Send updated player positions and stats
                await self.channel_layer.group_send(
                    self.room_group_name,
                    {
                        'type': 'player_progress',
                        'user_id': self.user_id,
                        'progress': progress,
                        'wpm': wpm,
                        'accuracy': accuracy,
                        'finished': finished,
                        'position': current_position
                    }
                )
                
                # Check if everyone has finished
                all_finished = all(user['finished'] or not user['connected'] for user in ROOMS[self.room_code]['users'].values())
                if all_finished and ROOMS[self.room_code]['status'] == 'racing':
                    await self.end_race()
    
    async def end_race_after_timeout(self):
        """End the race after 1 minute timeout"""
        await asyncio.sleep(60)  # 1 minute
        if self.room_code in ROOMS and ROOMS[self.room_code]['status'] == 'racing':
            await self.end_race()
    
    async def end_race(self):
        """End the race and show results"""
        if self.room_code in ROOMS:
            ROOMS[self.room_code]['status'] = 'finished'
            
            # Sort users by WPM for leaderboard
            leaderboard = sorted(
                [(user_id, user) for user_id, user in ROOMS[self.room_code]['users'].items() if user['connected']],
                key=lambda x: x[1]['wpm'],
                reverse=True
            )
            
            # Generate HTML for leaderboard
            leaderboard_html = ""
            for index, (user_id, user) in enumerate(leaderboard):
                leaderboard_html += f'''
                <div class="leaderboard-item">
                    <div>
                        <span class="leaderboard-rank">#{index + 1}</span>
                        <span class="player-name">{user['username']}</span>
                    </div>
                    <div>
                        <span class="badge bg-primary">{user['wpm']} WPM</span>
                        <span class="badge bg-secondary">{user['accuracy']}% Accuracy</span>
                    </div>
                </div>
                '''
            
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'game_update',
                    'event': 'race_ended',
                    'leaderboard_html': leaderboard_html
                }
            )
    
    async def send_room_update(self):
        """Send room state update to all users"""
        room_data = ROOMS[self.room_code]
        
        # Generate HTML for player list
        player_list_html = ""
        for user_id, user in room_data['users'].items():
            if not user['connected']:
                continue
                
            progress_bar = ""
            if user['progress'] > 0:
                progress_bar = f'''
                <div class="progress">
                    <div class="progress-bar" role="progressbar" 
                        style="width: {user['progress']}%" 
                        aria-valuenow="{user['progress']}" 
                        aria-valuemin="0" 
                        aria-valuemax="100"></div>
                </div>
                '''
                
            player_list_html += f'''
            <div class="player-item" data-user-id="{user_id}">
                <div>
                    <span class="player-name">{user['username']}</span>
                    {' <span class="badge bg-success">Finished</span>' if user['finished'] else ''}
                </div>
                <div>
                    <span class="badge bg-primary">{user['wpm']} WPM</span>
                </div>
                {progress_bar}
            </div>
            '''
        
        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'room_state',
                'status': room_data['status'],
                'player_list_html': player_list_html
            }
        )
    
    async def room_state(self, event):
        """Send room state to the WebSocket"""
        await self.send(text_data=json.dumps({
            'type': 'room_state',
            'status': event['status'],
            'player_list_html': event['player_list_html']
        }))
    
    async def user_update(self, event):
        """Send user update to the WebSocket"""
        await self.send(text_data=json.dumps({
            'type': 'user_update',
            'event': event['event'],
            'user_id': event['user_id'],
            'username': event['username']
        }))
    
    async def game_update(self, event):
        """Send game update to the WebSocket"""
        message = {
            'type': 'game_update',
            'event': event['event']
        }
        
        # Add additional fields based on event type
        if event['event'] == 'countdown':
            message['count'] = event['count']
        elif event['event'] == 'race_started':
            message['text'] = event['text']
            message['character_spans'] = event['character_spans']
        elif event['event'] == 'race_ended':
            message['leaderboard_html'] = event['leaderboard_html']
        
        await self.send(text_data=json.dumps(message))
    
    async def player_progress(self, event):
        """Send player progress update to the WebSocket"""
        await self.send(text_data=json.dumps({
            'type': 'player_progress',
            'user_id': event['user_id'],
            'progress': event['progress'],
            'wpm': event['wpm'],
            'accuracy': event['accuracy'],
            'finished': event['finished'],
            'position': event['position']
        }))
