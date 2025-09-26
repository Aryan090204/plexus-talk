// WebRTC variables (top में add कर रहे हैं)
let localStream = null;
let remoteStream = null;
let peerConnection = null;
let socket = null;
let isVideoCalling = false;
let currentMeetingId = null;
let currentDisplayName = null;
let isAudioMuted = false;
let isVideoDisabled = false;

// WebRTC configuration
const rtcConfiguration = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
    ]
};

// Initialize Socket.IO connection
function initSocket() {
    try {
        socket = io('http://localhost:3000');

        socket.on('connect', () => {
            console.log('Connected to signaling server');
        });

        socket.on('disconnect', () => {
            console.log('Disconnected from signaling server');
        });

        socket.on('user-joined', (data) => {
            console.log('User joined:', data);
            if (document.getElementById('remoteName')) {
                document.getElementById('remoteName').textContent = data.name || 'Participant';
            }
        });

        socket.on('offer', async (data) => {
            console.log('Received offer');
            await handleOffer(data);
        });

        socket.on('answer', async (data) => {
            console.log('Received answer');
            await handleAnswer(data);
        });

        socket.on('ice-candidate', async (data) => {
            console.log('Received ICE candidate');
            await handleIceCandidate(data);
        });
    } catch (error) {
        console.log('Socket.IO connection failed:', error);
    }
}

// WebRTC functions
async function initWebRTC() {
    try {
        const constraints = {
            video: !isVideoDisabled,
            audio: true
        };

        localStream = await navigator.mediaDevices.getUserMedia(constraints);

        const localVideo = document.getElementById('localVideo');
        if (localVideo) {
            localVideo.srcObject = localStream;
        }

        if (isAudioMuted) {
            toggleMicrophone();
        }

        createPeerConnection();

        console.log('WebRTC initialized successfully');
        return true;
    } catch (error) {
        console.error('Error initializing WebRTC:', error);
        alert('Camera/Microphone access denied');
        return false;
    }
}

function createPeerConnection() {
    peerConnection = new RTCPeerConnection(rtcConfiguration);

    localStream.getTracks().forEach(track => {
        peerConnection.addTrack(track, localStream);
    });

    peerConnection.ontrack = (event) => {
        console.log('Received remote stream');
        const remoteVideo = document.getElementById('remoteVideo');
        if (remoteVideo) {
            remoteVideo.srcObject = event.streams[0];
        }
        remoteStream = event.streams[0];
    };

    peerConnection.onicecandidate = (event) => {
        if (event.candidate && socket) {
            console.log('Sending ICE candidate');
            socket.emit('ice-candidate', {
                roomId: currentMeetingId,
                candidate: event.candidate
            });
        }
    };
}

async function createOffer() {
    try {
        const offer = await peerConnection.createOffer();
        await peerConnection.setLocalDescription(offer);

        if (socket) {
            socket.emit('offer', {
                roomId: currentMeetingId,
                offer: offer
            });
        }

        console.log('Offer created and sent');
    } catch (error) {
        console.error('Error creating offer:', error);
    }
}

async function handleOffer(data) {
    try {
        await peerConnection.setRemoteDescription(data.offer);

        const answer = await peerConnection.createAnswer();
        await peerConnection.setLocalDescription(answer);

        if (socket) {
            socket.emit('answer', {
                roomId: currentMeetingId,
                answer: answer
            });
        }

        console.log('Answer created and sent');
    } catch (error) {
        console.error('Error handling offer:', error);
    }
}

async function handleAnswer(data) {
    try {
        await peerConnection.setRemoteDescription(data.answer);
        console.log('Answer handled successfully');
    } catch (error) {
        console.error('Error handling answer:', error);
    }
}

async function handleIceCandidate(data) {
    try {
        await peerConnection.addIceCandidate(data.candidate);
        console.log('ICE candidate added');
    } catch (error) {
        console.error('Error adding ICE candidate:', error);
    }
}

function toggleMicrophone() {
    if (localStream) {
        const audioTrack = localStream.getAudioTracks()[0];
        if (audioTrack) {
            audioTrack.enabled = !audioTrack.enabled;
            isAudioMuted = !audioTrack.enabled;

            const micBtn = document.getElementById('toggleMicBtn');
            if (micBtn) {
                const micIcon = micBtn.querySelector('i');
                if (isAudioMuted) {
                    micBtn.classList.add('muted');
                    micIcon.className = 'fas fa-microphone-slash';
                } else {
                    micBtn.classList.remove('muted');
                    micIcon.className = 'fas fa-microphone';
                }
            }
        }
    }
}

function toggleVideo() {
    if (localStream) {
        const videoTrack = localStream.getVideoTracks()[0];
        if (videoTrack) {
            videoTrack.enabled = !videoTrack.enabled;
            isVideoDisabled = !videoTrack.enabled;

            const videoBtn = document.getElementById('toggleVideoBtn');
            if (videoBtn) {
                const videoIcon = videoBtn.querySelector('i');
                if (isVideoDisabled) {
                    videoBtn.classList.add('disabled');
                    videoIcon.className = 'fas fa-video-slash';
                } else {
                    videoBtn.classList.remove('disabled');
                    videoIcon.className = 'fas fa-video';
                }
            }
        }
    }
}

function endCall() {
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
    }

    if (peerConnection) {
        peerConnection.close();
        peerConnection = null;
    }

    if (socket && currentMeetingId) {
        socket.emit('leave-room', { roomId: currentMeetingId });
    }

    isVideoCalling = false;
    currentMeetingId = null;
    currentDisplayName = null;

    showPage('dashboard');

    console.log('Call ended');
}

// Wait for DOM to be fully loaded
document.addEventListener('DOMContentLoaded', function() {

// Initialize Socket.IO
initSocket();

// Get DOM elements
const pages = {
    login: document.getElementById('loginPage'),
    dashboard: document.getElementById('dashboardPage'),
    joinMeeting: document.getElementById('joinMeetingPage'),
    videoCall: document.getElementById('videoCallPage') // नया video call page
};

const authForms = {
    login: document.getElementById('loginForm'),
    register: document.getElementById('registerForm')
};

const formElements = {
    loginForm: document.getElementById('loginFormElement'),
    registerForm: document.getElementById('registerFormElement'),
    joinMeetingForm: document.getElementById('joinMeetingForm')
};

const buttons = {
    showRegister: document.getElementById('showRegister'),
    showLogin: document.getElementById('showLogin'),
    createMeeting: document.getElementById('createMeetingBtn'),
    joinMeeting: document.getElementById('joinMeetingBtn'),
    logout: document.getElementById('logoutBtn'),
    backToDashboard: document.getElementById('backToDashboard'),
    // WebRTC control buttons
    toggleMic: document.getElementById('toggleMicBtn'),
    toggleVideo: document.getElementById('toggleVideoBtn'),
    shareScreen: document.getElementById('shareScreenBtn'),
    endCall: document.getElementById('endCallBtn')
};

const modal = {
    success: document.getElementById('successModal'),
    closeSuccess: document.getElementById('closeSuccessModal'),
    message: document.getElementById('successMessage')
};

// State management
let currentUser = null;
let isLoading = false;

// Utility functions
function showPage(pageName) {
    console.log('Attempting to show page:', pageName);

    // Hide all pages
    Object.values(pages).forEach(page => {
        if (page) {
            page.classList.remove('active');
            page.style.display = 'none';
        }
    });

    // Show selected page
    if (pages[pageName]) {
        pages[pageName].style.display = 'flex';
        setTimeout(() => {
            pages[pageName].classList.add('active');
            pages[pageName].style.animation = 'fadeIn 0.6s ease-out';
        }, 50);

        // Trigger stagger animations for dashboard cards
        if (pageName === 'dashboard') {
            setTimeout(() => {
                const cards = document.querySelectorAll('.action-card');
                cards.forEach((card, index) => {
                    if (card) {
                        card.style.animation = `slideInUp 0.6s ease-out ${0.1 + (index * 0.1)}s both`;
                    }
                });
            }, 200);
        }

        console.log('Successfully showing page:', pageName);
    } else {
        console.error('Page not found:', pageName);
    }
}

function switchAuthForm(formName) {
    console.log('Switching to auth form:', formName);

    // Hide all auth forms
    Object.values(authForms).forEach(form => {
        if (form) {
            form.classList.remove('active');
        }
    });

    // Show selected form with animation
    if (authForms[formName]) {
        setTimeout(() => {
            authForms[formName].classList.add('active');
            authForms[formName].style.animation = 'slideInUp 0.4s ease-out';
        }, 100);
    }
}

function showLoadingButton(button, loading) {
    if (!button) return;

    const buttonIcon = button.querySelector('i:not(.fa-spinner)');
    const loadingElement = button.querySelector('.btn-loading');
    const buttonText = button.childNodes;

    if (loading) {
        button.disabled = true;
        if (buttonIcon) buttonIcon.style.visibility = 'hidden';
        if (loadingElement) loadingElement.classList.remove('hidden');

        // Hide text nodes
        buttonText.forEach(node => {
            if (node.nodeType === Node.TEXT_NODE) {
                node.textContent = '';
            }
        });
    } else {
        button.disabled = false;
        if (buttonIcon) buttonIcon.style.visibility = 'visible';
        if (loadingElement) loadingElement.classList.add('hidden');

        // Restore original text
        if (button.dataset.originalText) {
            const textNode = document.createTextNode(button.dataset.originalText);
            button.appendChild(textNode);
        }
    }
}

function showModal(message, type = 'success') {
    if (!modal.success || !modal.message) return;

    modal.message.textContent = message;
    modal.success.classList.remove('hidden');

    // Add entrance animation
    setTimeout(() => {
        const modalContent = modal.success.querySelector('.modal-content');
        if (modalContent) {
            modalContent.style.animation = 'slideInUp 0.4s ease-out';
        }
    }, 50);

    console.log('Showing modal:', message);
}

function hideModal() {
    if (modal.success) {
        modal.success.classList.add('hidden');
    }
}

function validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

function validatePassword(password) {
    return password.length >= 6;
}

function validateMeetingId(meetingId) {
    return meetingId.length >= 3;
}

function simulateAPICall(duration = 1000) {
    return new Promise(resolve => {
        setTimeout(resolve, duration);
    });
}

// Form handling functions
async function handleLogin(email, password, rememberMe) {
    console.log('Handling login for:', email);

    // Validation
    if (!validateEmail(email)) {
        throw new Error('Please enter a valid email address');
    }

    if (!validatePassword(password)) {
        throw new Error('Password must be at least 6 characters long');
    }

    // Simulate API call
    await simulateAPICall();

    // For demo purposes, accept any valid email/password
    currentUser = {
        name: 'Ayush kushwaha',
        email: email,
        avatar: null
    };

    // Update dashboard with user info
    const userNameElement = document.getElementById('userName');
    if (userNameElement) {
        userNameElement.textContent = currentUser.name;
    }

    console.log('Login successful for user:', currentUser);
    return currentUser;
}

async function handleRegister(name, email, password) {
    console.log('Handling registration for:', email);

    // Validation
    if (name.length < 2) {
        throw new Error('Name must be at least 2 characters long');
    }

    if (!validateEmail(email)) {
        throw new Error('Please enter a valid email address');
    }

    if (!validatePassword(password)) {
        throw new Error('Password must be at least 6 characters long');
    }

    // Simulate API call
    await simulateAPICall();

    currentUser = {
        name: name,
        email: email,
        avatar: null
    };

    // Update dashboard with user info
    const userNameElement = document.getElementById('userName');
    if (userNameElement) {
        userNameElement.textContent = currentUser.name;
    }

    console.log('Registration successful for user:', currentUser);
    return currentUser;
}

// Modified join meeting with WebRTC
async function handleJoinMeeting(meetingId, displayName, muteAudio, disableVideo) {
    console.log('Handling join meeting with WebRTC:', meetingId);

    // Validation
    if (!validateMeetingId(meetingId)) {
        throw new Error('Meeting ID must be at least 3 characters long');
    }

    if (displayName.length < 2) {
        throw new Error('Display name must be at least 2 characters long');
    }

    // Set current meeting info
    currentMeetingId = meetingId;
    currentDisplayName = displayName;
    isAudioMuted = muteAudio;
    isVideoDisabled = disableVideo;

    // Initialize WebRTC
    const webrtcInitialized = await initWebRTC();

    if (!webrtcInitialized) {
        throw new Error('Failed to initialize camera/microphone');
    }

    // Join the room via socket
    if (socket) {
        socket.emit('join-room', {
            roomId: meetingId,
            name: displayName
        });
    }

    // Show video call page
    showPage('videoCall');
    const meetingTitle = document.getElementById('meetingTitle');
    if (meetingTitle) {
        meetingTitle.textContent = `Meeting: ${meetingId}`;
    }

    // Wait a bit then create offer
    setTimeout(() => {
        createOffer();
    }, 1000);

    isVideoCalling = true;

    return {
        meetingId,
        displayName,
        settings: {
            audioMuted: muteAudio,
            videoDisabled: disableVideo
        }
    };
}

// Event listeners

// WebRTC Control Event Listeners
if (buttons.toggleMic) {
    buttons.toggleMic.addEventListener('click', toggleMicrophone);
}

if (buttons.toggleVideo) {
    buttons.toggleVideo.addEventListener('click', toggleVideo);
}

if (buttons.endCall) {
    buttons.endCall.addEventListener('click', () => {
        if (confirm('Are you sure you want to end the call?')) {
            endCall();
        }
    });
}

// Auth form switching
if (buttons.showRegister) {
    buttons.showRegister.addEventListener('click', (e) => {
        e.preventDefault();
        switchAuthForm('register');
    });
}

if (buttons.showLogin) {
    buttons.showLogin.addEventListener('click', (e) => {
        e.preventDefault();
        switchAuthForm('login');
    });
}

// Login form submission
if (formElements.loginForm) {
    formElements.loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (isLoading) return;

        const submitButton = e.target.querySelector('button[type="submit"]');
        const email = document.getElementById('loginEmail')?.value || '';
        const password = document.getElementById('loginPassword')?.value || '';
        const rememberMe = document.getElementById('rememberMe')?.checked || false;

        // Store original text for loading state
        if (submitButton && !submitButton.dataset.originalText) {
            submitButton.dataset.originalText = ' Sign In';
        }

        try {
            isLoading = true;
            showLoadingButton(submitButton, true);

            await handleLogin(email, password, rememberMe);

            showModal('Login successful! Welcome back to PlexusTalk!');

            // Navigate to dashboard after a short delay
            setTimeout(() => {
                hideModal();
                showPage('dashboard');
            }, 1500);

        } catch (error) {
            console.error('Login error:', error);
            showModal(error.message, 'error');
        } finally {
            isLoading = false;
            showLoadingButton(submitButton, false);
        }
    });
}

// Register form submission
if (formElements.registerForm) {
    formElements.registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (isLoading) return;

        const submitButton = e.target.querySelector('button[type="submit"]');
        const name = document.getElementById('registerName')?.value || '';
        const email = document.getElementById('registerEmail')?.value || '';
        const password = document.getElementById('registerPassword')?.value || '';

        if (submitButton && !submitButton.dataset.originalText) {
            submitButton.dataset.originalText = ' Create Account';
        }

        try {
            isLoading = true;
            showLoadingButton(submitButton, true);

            await handleRegister(name, email, password);

            showModal('Account created successfully! Welcome to PlexusTalk!');

            setTimeout(() => {
                hideModal();
                showPage('dashboard');
            }, 1500);

        } catch (error) {
            console.error('Registration error:', error);
            showModal(error.message, 'error');
        } finally {
            isLoading = false;
            showLoadingButton(submitButton, false);
        }
    });
}

// Dashboard actions - Modified create meeting with WebRTC
if (buttons.createMeeting) {
    buttons.createMeeting.addEventListener('click', async () => {
        buttons.createMeeting.style.transform = 'scale(0.95)';
        setTimeout(() => {
            buttons.createMeeting.style.transform = '';
        }, 150);

        // Generate meeting ID and start instant meeting
        const meetingId = 'MTG-' + Math.random().toString(36).substring(2, 8).toUpperCase();
        currentMeetingId = meetingId;
        currentDisplayName = currentUser ? currentUser.name : 'Host';

        showModal(`Creating meeting room ${meetingId}...`);

        try {
            // Initialize WebRTC for instant meeting
            const webrtcInitialized = await initWebRTC();

            if (webrtcInitialized) {
                // Join the room via socket
                if (socket) {
                    socket.emit('join-room', {
                        roomId: meetingId,
                        name: currentDisplayName
                    });
                }

                hideModal();
                showPage('videoCall');
                const meetingTitle = document.getElementById('meetingTitle');
                if (meetingTitle) {
                    meetingTitle.textContent = `Meeting: ${meetingId}`;
                }
                isVideoCalling = true;

                alert(`Meeting ${meetingId} created! Share this ID with others.`);
            } else {
                throw new Error('Failed to initialize camera/microphone');
            }
        } catch (error) {
            hideModal();
            showModal('Failed to create meeting: ' + error.message, 'error');
        }
    });
}

if (buttons.joinMeeting) {
    buttons.joinMeeting.addEventListener('click', () => {
        buttons.joinMeeting.style.transform = 'scale(0.95)';
        setTimeout(() => {
            buttons.joinMeeting.style.transform = '';
        }, 150);

        showPage('joinMeeting');
    });
}

if (buttons.logout) {
    buttons.logout.addEventListener('click', () => {
        buttons.logout.style.transform = 'scale(0.95)';
        setTimeout(() => {
            buttons.logout.style.transform = '';
        }, 150);

        // Clear user data
        currentUser = null;

        // Reset forms
        if (formElements.loginForm) formElements.loginForm.reset();
        if (formElements.registerForm) formElements.registerForm.reset();

        // Show logout message
        showModal('Logged out successfully. See you soon!');

        setTimeout(() => {
            hideModal();
            switchAuthForm('login');
            showPage('login');
        }, 1500);
    });
}

// Join meeting form submission - Modified with WebRTC
if (formElements.joinMeetingForm) {
    formElements.joinMeetingForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (isLoading) return;

        const submitButton = e.target.querySelector('button[type="submit"]');
        const meetingId = document.getElementById('meetingId')?.value || '';
        const displayName = document.getElementById('displayName')?.value || '';
        const muteAudio = document.getElementById('muteAudio')?.checked || false;
        const disableVideo = document.getElementById('disableVideo')?.checked || false;

        if (submitButton && !submitButton.dataset.originalText) {
            submitButton.dataset.originalText = ' Join Meeting';
        }

        try {
            isLoading = true;
            showLoadingButton(submitButton, true);

            const meetingData = await handleJoinMeeting(meetingId, displayName, muteAudio, disableVideo);

            showModal(`Joining meeting ${meetingData.meetingId}... Please wait while we connect you!`);

            setTimeout(() => {
                hideModal();
                alert(`Successfully joined meeting! Welcome, ${meetingData.displayName}!`);
            }, 2000);

        } catch (error) {
            console.error('Join meeting error:', error);
            showModal(error.message, 'error');
        } finally {
            isLoading = false;
            showLoadingButton(submitButton, false);
        }
    });
}

// Back to dashboard
if (buttons.backToDashboard) {
    buttons.backToDashboard.addEventListener('click', () => {
        showPage('dashboard');
        // Reset join meeting form
        if (formElements.joinMeetingForm) formElements.joinMeetingForm.reset();
    });
}

// Modal close
if (modal.closeSuccess) {
    modal.closeSuccess.addEventListener('click', hideModal);
}

// Close modal when clicking outside
if (modal.success) {
    modal.success.addEventListener('click', (e) => {
        if (e.target === modal.success) {
            hideModal();
        }
    });
}

// Social login buttons (demo)
document.querySelectorAll('.social-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
        e.preventDefault();
        if (isLoading) return;

        const provider = btn.classList.contains('google') ? 'Google' :
                        btn.classList.contains('apple') ? 'Apple' : 'GitHub';

        // Add click animation
        btn.style.transform = 'scale(0.95)';
        setTimeout(() => {
            btn.style.transform = '';
        }, 150);

        try {
            isLoading = true;
            showModal(`Authenticating with ${provider}...`);

            // Simulate social login
            await simulateAPICall(1500);

            // For demo, create a user account
            currentUser = {
                name: 'Ayush kushwaha',
                email: `user@${provider.toLowerCase()}.com`,
                avatar: null
            };

            const userNameElement = document.getElementById('userName');
            if (userNameElement) {
                userNameElement.textContent = currentUser.name;
            }

            hideModal();
            showModal(`Successfully logged in with ${provider}! Welcome to PlexusTalk!`);

            setTimeout(() => {
                hideModal();
                showPage('dashboard');
            }, 1500);

        } catch (error) {
            console.error('Social login error:', error);
            showModal(`${provider} login failed. Please try again.`, 'error');
        } finally {
            isLoading = false;
        }
    });
});

// Floating label animation for form inputs
document.querySelectorAll('.form-input').forEach(input => {
    // Handle initial state
    if (input.value.trim() !== '') {
        input.classList.add('has-value');
    }

    input.addEventListener('input', () => {
        if (input.value.trim() !== '') {
            input.classList.add('has-value');
        } else {
            input.classList.remove('has-value');
        }
    });

    input.addEventListener('focus', () => {
        input.classList.add('focused');
    });

    input.addEventListener('blur', () => {
        input.classList.remove('focused');
    });
});

// Add hover effects to action cards
document.querySelectorAll('.action-card').forEach(card => {
    card.addEventListener('mouseenter', () => {
        card.style.transform = 'translateY(-10px) scale(1.02)';
    });

    card.addEventListener('mouseleave', () => {
        card.style.transform = 'translateY(0) scale(1)';
    });
});

// Add ripple effect to buttons
document.querySelectorAll('.btn').forEach(button => {
    button.addEventListener('click', function(e) {
        let ripple = document.createElement('span');
        let rect = this.getBoundingClientRect();
        let size = Math.max(rect.width, rect.height);
        let x = e.clientX - rect.left - size / 2;
        let y = e.clientY - rect.top - size / 2;

        ripple.style.cssText = `
            position: absolute;
            width: ${size}px;
            height: ${size}px;
            left: ${x}px;
            top: ${y}px;
            background: rgba(255, 255, 255, 0.3);
            border-radius: 50%;
            transform: scale(0);
            animation: ripple 0.6s ease-out;
            pointer-events: none;
        `;

        this.style.position = 'relative';
        this.style.overflow = 'hidden';
        this.appendChild(ripple);

        setTimeout(() => {
            ripple.remove();
        }, 600);
    });
});

// Add CSS for ripple animation
const rippleStyle = document.createElement('style');
rippleStyle.textContent = `
    @keyframes ripple {
        to {
            transform: scale(2);
            opacity: 0;
        }
    }
`;
document.head.appendChild(rippleStyle);

// Keyboard navigation
document.addEventListener('keydown', (e) => {
    // Close modal with Escape key
    if (e.key === 'Escape' && modal.success && !modal.success.classList.contains('hidden')) {
        hideModal();
    }

    // Quick navigation shortcuts
    if (e.ctrlKey || e.metaKey) {
        switch(e.key) {
            case '1':
                e.preventDefault();
                if (pages.dashboard && pages.dashboard.classList.contains('active') && buttons.createMeeting) {
                    buttons.createMeeting.click();
                }
                break;
            case '2':
                e.preventDefault();
                if (pages.dashboard && pages.dashboard.classList.contains('active') && buttons.joinMeeting) {
                    buttons.joinMeeting.click();
                }
                break;
            case 'l':
                e.preventDefault();
                if (pages.dashboard && pages.dashboard.classList.contains('active') && buttons.logout) {
                    buttons.logout.click();
                }
                break;
        }
    }
});

// Initialize app
function initApp() {
    console.log('Initializing PlexusTalk application...');

    // Start with login page
    showPage('login');
    switchAuthForm('login');

    // Initialize floating particles animation
    setTimeout(() => {
        document.querySelectorAll('.floating-particle, .floating-shape').forEach((particle, index) => {
            particle.style.animationDelay = `${index * 0.5}s`;
            particle.style.opacity = '1';
        });
    }, 500);

    console.log('PlexusTalk initialized successfully');
}

// Start the application
initApp();

// Debug helpers
window.PlexusTalkDebug = {
    showPage,
    switchAuthForm,
    showModal,
    hideModal,
    getCurrentUser: () => currentUser,
    version: '1.0.0',
    testLogin: () => {
        document.getElementById('loginEmail').value = 'test@example.com';
        document.getElementById('loginPassword').value = 'password123';
        formElements.loginForm.dispatchEvent(new Event('submit'));
    }
};

});