document.addEventListener('DOMContentLoaded', function() {
    // DOM Elements
    const textDisplay = document.getElementById('text-display');
    const typingInput = document.getElementById('typing-input');
    const startButton = document.getElementById('start-button');
    const timeElement = document.getElementById('time');
    const wpmElement = document.getElementById('wpm');
    const accuracyElement = document.getElementById('accuracy');
    const roomStatus = document.getElementById('room-status');
    const playerList = document.getElementById('player-list');
    const countdown = document.getElementById('countdown');
    const raceContainer = document.getElementById('race-container');
    const leaderboard = document.getElementById('leaderboard');
    const leaderboardList = document.getElementById('leaderboard-list');

    // Game state variables
    let currentText = '';
    let typedCharacters = 0;
    let correctCharacters = 0;
    let startTime = null;
    let timerInterval = null;
    let gameActive = false;
    let timeLeft = 60; // 1 minute
    let userFinished = false;
    let ws = null;
    let userName = localStorage.getItem('userName') || `Player ${Math.floor(Math.random() * 1000)}`;
    let userId = null;

    // Connect to WebSocket
    function connectWebSocket() {
        ws = new WebSocket(`ws://${window.location.host}/ws/room/${ROOM_CODE}/`);
        
        ws.onopen = function(e) {
            console.log('WebSocket connection established');
            
            // If we have a username in localStorage, send it
            if (userName) {
                ws.send(JSON.stringify({
                    type: 'username_change',
                    username: userName
                }));
            }
        };
        
        ws.onmessage = function(e) {
            const data = JSON.parse(e.data);
            handleWebSocketMessage(data);
        };
        
        ws.onclose = function(e) {
            console.log('WebSocket connection closed');
            // Try to reconnect after 1 second
            setTimeout(connectWebSocket, 1000);
        };
        
        ws.onerror = function(e) {
            console.error('WebSocket error:', e);
        };
    }

    // Handle WebSocket messages
    function handleWebSocketMessage(data) {
        const messageType = data.type;
        
        if (messageType === 'room_state') {
            // Update room state
            updateRoomState(data);
        } else if (messageType === 'user_update') {
            // Handle user join/leave events
            handleUserUpdate(data);
        } else if (messageType === 'game_update') {
            // Handle game events (countdown, start, end)
            handleGameUpdate(data);
        }
    }

    // Update room state based on server data
    function updateRoomState(data) {
        // Update room status
        const status = data.status;
        
        if (status === 'waiting') {
            roomStatus.textContent = 'Waiting for players...';
            startButton.style.display = 'inline-block';
        } else if (status === 'countdown') {
            roomStatus.textContent = 'Race starting soon...';
            startButton.style.display = 'none';
        } else if (status === 'racing') {
            roomStatus.textContent = 'Race in progress...';
            startButton.style.display = 'none';
        } else if (status === 'finished') {
            roomStatus.textContent = 'Race finished!';
            startButton.style.display = 'inline-block';
        }
        
        // Update player list
        updatePlayerList(data.users);
        
        // If racing and text is available, update text
        if (status === 'racing' && data.text && !gameActive) {
            startRace(data.text);
        }
    }

    // Update player list based on server data
    function updatePlayerList(users) {
        playerList.innerHTML = '';
        
        users.forEach(user => {
            const playerItem = document.createElement('div');
            playerItem.className = 'player-item';
            playerItem.setAttribute('data-user-id', user.user_id);
            
            // Check if this is the current user
            if (!userId && user.username === userName) {
                userId = user.user_id;
            }
            
            let progressBar = '';
            if (user.progress > 0) {
                progressBar = `
                    <div class="progress">
                        <div class="progress-bar" role="progressbar" 
                            style="width: ${user.progress}%" 
                            aria-valuenow="${user.progress}" 
                            aria-valuemin="0" 
                            aria-valuemax="100"></div>
                    </div>
                `;
            }
            
            playerItem.innerHTML = `
                <div>
                    <span class="player-name">${user.username}</span>
                    ${user.finished ? ' <span class="badge bg-success">Finished</span>' : ''}
                </div>
                <div>
                    <span class="badge bg-primary">${user.wpm} WPM</span>
                </div>
                ${progressBar}
            `;
            
            playerList.appendChild(playerItem);
        });
    }

    // Handle user join/leave events
    function handleUserUpdate(data) {
        const event = data.event;
        
        if (event === 'joined') {
            console.log(`${data.username} joined the room`);
        } else if (event === 'left') {
            console.log(`${data.username} left the room`);
        }
    }

    // Handle game events (countdown, start, end)
    function handleGameUpdate(data) {
        const event = data.event;
        
        if (event === 'countdown_started') {
            // Show countdown
            countdown.style.display = 'block';
            raceContainer.style.display = 'none';
            leaderboard.style.display = 'none';
        } else if (event === 'countdown') {
            // Update countdown
            countdown.textContent = data.count;
        } else if (event === 'race_started') {
            // Start race
            countdown.style.display = 'none';
            raceContainer.style.display = 'block';
            leaderboard.style.display = 'none';
            
            // Start the race with the provided text
            startRace(data.text);
        } else if (event === 'race_ended') {
            // End race and show leaderboard
            endRace();
            
            // Display leaderboard
            showLeaderboard(data.leaderboard);
        }
    }

    // Start the race
    function startRace(text) {
        currentText = text;
        gameActive = true;
        userFinished = false;
        startTime = new Date();
        typedCharacters = 0;
        correctCharacters = 0;
        timeLeft = 60;
        
        // Display text
        displayText();
        
        // Update UI
        timeElement.textContent = '01:00';
        wpmElement.textContent = '0';
        accuracyElement.textContent = '100%';
        
        // Focus on typing input
        typingInput.value = '';
        typingInput.focus();
        
        // Start timer
        timerInterval = setInterval(updateTimer, 1000);
    }

    // Display text in the text display element
    function displayText() {
        textDisplay.innerHTML = '';
        
        // Create a span for each character in the text
        for (let i = 0; i < currentText.length; i++) {
            const charSpan = document.createElement('span');
            charSpan.textContent = currentText[i];
            textDisplay.appendChild(charSpan);
        }
    }

    // Update timer every second
    function updateTimer() {
        timeLeft--;
        
        if (timeLeft <= 0) {
            endRace();
            return;
        }
        
        // Format time as MM:SS
        const minutes = Math.floor(timeLeft / 60).toString().padStart(2, '0');
        const seconds = (timeLeft % 60).toString().padStart(2, '0');
        timeElement.textContent = `${minutes}:${seconds}`;
    }

    // Calculate WPM (Words Per Minute)
    function calculateWPM() {
        if (!startTime) return 0;
        
        const elapsedTime = (new Date() - startTime) / 1000 / 60; // in minutes
        const wordCount = typedCharacters / 5; // assuming 5 characters per word
        
        return Math.round(wordCount / elapsedTime);
    }

    // Calculate accuracy percentage
    function calculateAccuracy() {
        if (typedCharacters === 0) return 100;
        return Math.round((correctCharacters / typedCharacters) * 100);
    }

    // End the race
    function endRace() {
        if (!gameActive) return;
        
        gameActive = false;
        clearInterval(timerInterval);
        
        // Remove focus from typing input
        typingInput.blur();
        
        // Send final progress to server if not already sent
        if (!userFinished) {
            sendProgress(true);
        }
    }

    // Show leaderboard
    function showLeaderboard(leaderboardData) {
        leaderboardList.innerHTML = '';
        
        leaderboardData.forEach((player, index) => {
            const leaderboardItem = document.createElement('div');
            leaderboardItem.className = 'leaderboard-item';
            
            const isCurrentUser = player.user_id === userId;
            
            leaderboardItem.innerHTML = `
                <div>
                    <span class="leaderboard-rank">#${index + 1}</span>
                    <span class="player-name ${isCurrentUser ? 'fw-bold' : ''}">${player.username}</span>
                </div>
                <div>
                    <span class="badge bg-primary">${player.wpm} WPM</span>
                    <span class="badge bg-secondary">${player.accuracy}% Accuracy</span>
                </div>
            `;
            
            leaderboardList.appendChild(leaderboardItem);
        });
        
        leaderboard.style.display = 'block';
    }

    // Handle typing
    function handleTyping() {
        if (!gameActive) return;
        
        const typed = typingInput.value;
        typedCharacters = typed.length;
        
        // Reset correct characters count
        correctCharacters = 0;
        
        // Compare each character with the original text
        const textSpans = textDisplay.querySelectorAll('span');
        
        for (let i = 0; i < textSpans.length; i++) {
            // Reset classes
            textSpans[i].className = '';
            
            if (i < typed.length) {
                // Mark as typed
                textSpans[i].classList.add('typed-char');
                
                if (typed[i] === currentText[i]) {
                    // Correct character
                    textSpans[i].classList.add('correct-char');
                    correctCharacters++;
                } else {
                    // Incorrect character
                    textSpans[i].classList.add('incorrect-char');
                }
            } else if (i === typed.length) {
                // Current character cursor
                textSpans[i].classList.add('current-char');
            }
        }
        
        // Update stats
        const wpm = calculateWPM();
        const accuracy = calculateAccuracy();
        wpmElement.textContent = wpm;
        accuracyElement.textContent = accuracy + '%';
        
        // Send progress to server
        const progress = Math.min(100, (typed.length / currentText.length) * 100);
        sendProgress(typed.length === currentText.length, progress, wpm, accuracy);
        
        // Check if text is completed
        if (typed.length === currentText.length && !userFinished) {
            userFinished = true;
            // Don't end the race, let the server decide when to end it
        }
    }

    // Send progress to server
    function sendProgress(finished = false, progress = 0, wpm = 0, accuracy = 0) {
        if (!ws || ws.readyState !== WebSocket.OPEN) return;
        
        // If progress not provided, calculate it
        if (!progress) {
            progress = Math.min(100, (typingInput.value.length / currentText.length) * 100);
        }
        
        // If wpm not provided, calculate it
        if (!wpm) {
            wpm = calculateWPM();
        }
        
        // If accuracy not provided, calculate it
        if (!accuracy) {
            accuracy = calculateAccuracy();
        }
        
        ws.send(JSON.stringify({
            type: 'typing_progress',
            progress: progress,
            wpm: wpm,
            accuracy: accuracy,
            finished: finished
        }));
    }

    // Event listeners
    startButton.addEventListener('click', function() {
        if (!ws || ws.readyState !== WebSocket.OPEN) return;
        
        ws.send(JSON.stringify({
            type: 'start_game'
        }));
    });
    
    typingInput.addEventListener('input', handleTyping);
    
    // Make sure typing input is always focused when clicking on the text display
    textDisplay.addEventListener('click', function() {
        if (gameActive) {
            typingInput.focus();
        }
    });
    
    // Save username to localStorage
    window.addEventListener('beforeunload', function() {
        localStorage.setItem('userName', userName);
    });
    
    // Connect to WebSocket when page loads
    connectWebSocket();
});