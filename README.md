# TurboType - Speed Typing Game

TurboType is a real-time speed typing game built with Django and Django Channels. It features both solo practice mode and multiplayer racing with real-time updates.


## Features

- **Solo Practice Mode**: Test and improve your typing speed and accuracy with a 1-minute typing test
- **Multiplayer Racing**: Create or join typing race rooms to compete with friends in real-time
- **Live Progress Tracking**: See your progress and other players' progress in real-time
- **Performance Metrics**: Track WPM (Words Per Minute) and accuracy as you type
- **Leaderboards**: See final race results with rankings based on speed and accuracy

## Tech Stack

- **Backend**: Django 4.2+
- **Real-time Communication**: Django Channels with WebSockets
- **Message Broker**: Redis
- **ASGI Server**: Daphne
- **Frontend**: Django Template Language, Bootstrap, minimal JavaScript

## Architecture

TurboType uses a server-centric approach with most of the logic implemented on the server side:

- **Django Views**: Handle HTTP requests for the main pages
- **Django Channels Consumers**: Handle WebSocket connections for real-time features
- **Django Templates**: Generate HTML on the server side with minimal JavaScript
- **WebSockets**: Push real-time updates to all clients in a room

## Installation

### Prerequisites

- Python 3.8+
- Redis server

### Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/Girish2301/TurboType.git
   cd TurboType
   ```

2. Create a virtual environment and activate it:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Run database migrations:
   ```bash
   python manage.py migrate
   ```

5. Start the Redis server:
   ```bash
   # Install Redis if not already installed
   # On Windows, you can use WSL or Redis for Windows
   ```

## Running the Application

TurboType requires two servers to run:

1. Django HTTP server:
   ```bash
   python manage.py runserver 4500
   ```

2. Daphne ASGI server for WebSockets:
   ```bash
   daphne TurboType.asgi:application -p 4600
   ```

3. Open your browser and navigate to:
   ```
   http://localhost:4500
   ```

## How to Play

### Solo Practice Mode

1. Click on the "Practice" button on the home page
2. Click "Start Typing" to begin the 1-minute typing test
3. Type the displayed text as quickly and accurately as possible
4. After 1 minute or when you complete the text, your results will be displayed
5. Click "Try Again" to start a new practice session

### Multiplayer Racing

#### Creating a Room

1. Click on the "Create Room" button on the home page
2. Enter your display name
3. Share the generated room code with friends
4. Once other players have joined, click "Start Race" to begin the countdown

#### Joining a Room

1. Click on the "Join Room" button on the home page
2. Enter your display name and the room code shared with you
3. Wait for the room creator to start the race

### During a Race

- A 5-second countdown will appear before the race starts
- Type the displayed text as quickly and accurately as possible
- See your progress and other players' progress in real-time
- After 1 minute or when all players finish, the final results will be displayed

## Project Structure

```
TurboType/
│
├── TurboType/           # Project settings
│   ├── settings.py      # Django settings
│   ├── urls.py          # Main URL routing
│   ├── asgi.py          # ASGI configuration for Channels
│   └── wsgi.py          # WSGI configuration
│
├── base/                # Main app
│   ├── consumers.py     # WebSocket consumers
│   ├── routing.py       # WebSocket URL routing
│   ├── views.py         # HTTP views
│   ├── urls.py          # URL patterns
│   ├── templates/       # HTML templates
│   │   └── base/
│   │       ├── base.html         # Base template
│   │       ├── home.html         # Home page
│   │       ├── practice.html     # Practice mode
│   │       ├── create_room.html  # Create room page
│   │       ├── join_room.html    # Join room page
│   │       └── room.html         # Room page
│   │
│   └── static/          # Static files
│       └── base/
│           ├── css/     # CSS files
│           ├── js/      # JavaScript files
│           └── img/     # Images
│
└── manage.py            # Django management script
```

## Server-Side DOM Manipulation

TurboType demonstrates how to build interactive applications with minimal JavaScript by leveraging server-side rendering and WebSockets:

1. **Template-Generated Elements**: Django templates pre-render typed text characters as spans for styling
2. **HTML Over WebSockets**: Server sends pre-rendered HTML chunks instead of raw data
3. **Minimal Client Logic**: JavaScript only handles essential real-time interactions
4. **Data Attributes**: Server passes data to client via HTML5 data attributes

This approach combines the power of server-side processing with the interactivity of modern web applications.

---

<div align="center">
Made with ❤️ by Girish Kumar
</div>