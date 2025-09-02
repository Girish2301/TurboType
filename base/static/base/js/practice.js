document.addEventListener('DOMContentLoaded', function() {
    // DOM Elements
    const textDisplay = document.getElementById('text-display');
    const typingInput = document.getElementById('typing-input');
    const startButton = document.getElementById('start-button');
    const tryAgainButton = document.getElementById('try-again-button');
    const timeElement = document.getElementById('time');
    const wpmElement = document.getElementById('wpm');
    const accuracyElement = document.getElementById('accuracy');
    const practiceControls = document.getElementById('practice-controls');
    const resultsDiv = document.getElementById('results');
    const resultWpm = document.getElementById('result-wpm');
    const resultAccuracy = document.getElementById('result-accuracy');

    // Game state variables
    let currentText = '';
    let typedCharacters = 0;
    let correctCharacters = 0;
    let startTime = null;
    let timerInterval = null;
    let gameActive = false;
    let timeLeft = 60; // 1 minute

    // Fetch text from API
    async function fetchText() {
        try {
            const response = await fetch('/api/get-text/');
            const data = await response.json();
            return data.text;
        } catch (error) {
            console.error('Error fetching text:', error);
            return 'The quick brown fox jumps over the lazy dog.'; // Fallback
        }
    }

    // Initialize the game
    async function initGame() {
        // Reset game state
        currentText = await fetchText();
        typedCharacters = 0;
        correctCharacters = 0;
        startTime = null;
        gameActive = false;
        timeLeft = 60;
        
        // Update UI
        timeElement.textContent = '01:00';
        wpmElement.textContent = '0';
        accuracyElement.textContent = '100%';
        
        // Display text
        displayText();
        
        // Show start button, hide results
        practiceControls.style.display = 'block';
        resultsDiv.style.display = 'none';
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

    // Start the game
    function startGame() {
        gameActive = true;
        startTime = new Date();
        
        // Hide start button
        practiceControls.style.display = 'none';
        
        // Focus on typing input
        typingInput.value = '';
        typingInput.focus();
        
        // Start timer
        timerInterval = setInterval(updateTimer, 1000);
    }

    // Update timer every second
    function updateTimer() {
        timeLeft--;
        
        if (timeLeft <= 0) {
            endGame();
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

    // End the game
    function endGame() {
        gameActive = false;
        clearInterval(timerInterval);
        
        // Show final results
        resultWpm.textContent = calculateWPM();
        resultAccuracy.textContent = calculateAccuracy() + '%';
        resultsDiv.style.display = 'block';
        
        // Remove focus from typing input
        typingInput.blur();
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
        wpmElement.textContent = calculateWPM();
        accuracyElement.textContent = calculateAccuracy() + '%';
        
        // Check if text is completed
        if (typed.length === currentText.length) {
            endGame();
        }
    }

    // Event listeners
    startButton.addEventListener('click', startGame);
    tryAgainButton.addEventListener('click', initGame);
    typingInput.addEventListener('input', handleTyping);
    
    // Make sure typing input is always focused when clicking on the text display
    textDisplay.addEventListener('click', function() {
        if (gameActive) {
            typingInput.focus();
        }
    });
    
    // Initialize game on page load
    initGame();
});
