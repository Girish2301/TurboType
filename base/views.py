
from django.shortcuts import render, redirect
from django.http import JsonResponse
import random
import string

# Example texts for typing practice
PRACTICE_TEXTS = [
    "The quick brown fox jumps over the lazy dog.",
    "Django makes it easier to build better web apps more quickly and with less code.",
    "Practice typing to improve your speed and accuracy.",
    "Python is a powerful programming language for web development.",
    "Typing fast and accurately is a valuable skill for everyone.",
    "Web development requires a combination of technical and creative skills.",
    "Good developers write code that humans can understand.",
    "Learning to type quickly can save you hours of time each week.",
    "Consistency is more important than intensity when learning a new skill.",
    "Programming is thinking, not typing, but typing quickly helps you program faster."
]

def home(request):
    """Home page view with three main options"""
    return render(request, 'base/home.html')

def practice(request):
    """Solo practice typing game view with more server-side logic"""
    # Get a random text for typing practice
    text = random.choice(PRACTICE_TEXTS)
    
    # Split the text into characters for easier styling in the template
    characters = [{'char': char, 'index': i} for i, char in enumerate(text)]
    
    # Pass context to the template
    context = {
        'text': text,
        'characters': characters,
        'initial_time': 60,  # 1 minute in seconds
    }
    
    return render(request, 'base/practice.html', context)

def create_room(request):
    """Create a new typing race room"""
    if request.method == 'POST':
        # Generate a random room code
        room_code = ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))
        return redirect('room', room_code=room_code)
    return render(request, 'base/create_room.html')

def join_room(request):
    """Join an existing typing race room"""
    if request.method == 'POST':
        room_code = request.POST.get('room_code', '').strip().upper()
        if room_code:
            return redirect('room', room_code=room_code)
    return render(request, 'base/join_room.html')

def room(request, room_code):
    """Room view for multiplayer typing race"""
    context = {
        'room_code': room_code
    }
    return render(request, 'base/room.html', context)

def get_text(request):
    """API endpoint to get a random typing text"""
    text = random.choice(PRACTICE_TEXTS)
    return JsonResponse({"text": text})
