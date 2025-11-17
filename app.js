// --- INÍCIO DO CÓDIGO DE INTEGRAÇÃO BLUETOOTH ---
// Este bloco faz a "ponte" entre o ESP32 e o App

// UUIDs do seu código ESP32_Servo_Feedback_v3.ino
const SERVICE_UUID = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
const CHARACTERISTIC_UUID = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';

let esp32Device = null;
let alertCharacteristic = null;

// Função principal para conectar ao relógio (será chamada pelo clique no HTML)
async function conectarAoRelogio() {
    try {
        console.log('Procurando dispositivo...');
        // Mostra o popup do navegador pedindo para o usuário escolher o dispositivo
        esp32Device = await navigator.bluetooth.requestDevice({
            filters: [{ services: [SERVICE_UUID] }] // Filtra apenas pelo nosso serviço
        });
        
        console.log('Dispositivo selecionado:', esp32Device.name);
        
        // Adiciona um "ouvinte" para caso a conexão caia
        esp32Device.addEventListener('gattserverdisconnected', onDisconnected);
        
        console.log('Conectando ao servidor GATT...');
        const server = await esp32Device.gatt.connect();
        
        console.log('Obtendo serviço...');
        const service = await server.getPrimaryService(SERVICE_UUID);
        
        console.log('Obtendo característica...');
        alertCharacteristic = await service.getCharacteristic(CHARACTERISTIC_UUID);
        
        console.log('Iniciando notificações (Subscribe)...');
        // Começa a "ouvir" a característica
        await alertCharacteristic.startNotifications();
        
        // Adiciona o "ouvinte" principal para o SINAL DE ALERTA "1"
        alertCharacteristic.addEventListener('characteristicvaluechanged', handleNotifications);
        
        console.log('CONECTADO e ouvindo alertas!');
        
        // Atualiza a UI (usando a função que o grupo já fez)
        appData.configuracoes.relogioConectado = true;
        updateConnectionStatus(); // <-- Função existente do app.js

    } catch(error) {
        console.error('Erro ao conectar:', error);
        // Se der erro (ex: usuário cancelou), garante que o status mostre "desconectado"
        appData.configuracoes.relogioConectado = false;
        updateConnectionStatus(); // <-- Função existente do app.js
    }
}

// Chamado quando o dispositivo é desconectado (ex: ESP32 dormiu ou saiu de perto)
function onDisconnected(event) {
    console.log('Dispositivo desconectado.');
    appData.configuracoes.relogioConectado = false;
    updateConnectionStatus(); // <-- Função existente do app.js
}

// *** A MÁGICA ACONTECE AQUI ***
// Chamado QUANDO O ESP32 MANDA O SINAL (o "1")
function handleNotifications(event) {
    let value = event.target.value;
    let decoder = new TextDecoder('utf-8'); // Decodifica os dados recebidos
    let signal = decoder.decode(value);

    console.log('Sinal BLE recebido:', signal);

    // Se o sinal for "1" (o que definimos no ESP32)
    if (signal === '1') {
        console.log('!!! ALERTA RECEBIDO DO RELÓGIO !!!');
        
        // Aciona o modal de alerta que O GRUPO FEZ!
        if (!alertActive) { 
            alertActive = true;
            showAlertModal(); // <-- Função existente do app.js
            addToHistory();   // <-- Função existente do app.js
        }
    }
}

// Exporta a nova função para o HTML
window.conectarAoRelogio = conectarAoRelogio;

// --- FIM DO CÓDIGO DE INTEGRAÇÃO BLUETOOTH ---


// O resto do app.js original do grupo começa aqui...
// Guardiã App JavaScript

// App Data
let appData = {
    contatos: [
        {
            id: 1,
            nome: "Maria Silva",
            telefone: "(11) 99999-1234",
            temApp: true
        },
        {
            id: 2,
            nome: "João Santos",
            telefone: "(11) 98888-5678",
            temApp: true
        },
        {
            id: 3,
            nome: "Ana Costa",
            telefone: "(11) 97777-9012",
            temApp: false
        }
    ],
    historico: [
        {
            id: 1,
            data: "2024-10-01",
            hora: "22:30",
            endereco: "Rua das Flores, 123 - Centro",
            contatosNotificados: 3,
            latitude: -23.550520,
            longitude: -46.633308
        },
        {
            id: 2,
            data: "2024-09-28",
            hora: "19:45",
            endereco: "Av. Paulista, 1000 - Bela Vista",
            contatosNotificados: 2,
            latitude: -23.561414,
            longitude: -46.656219
        }
    ],
    configuracoes: {
        mensagemPadrao: "Estou em situação de risco e preciso de ajuda urgente!",
        intensidadeVibracao: 80,
        geolocalizacaoAtiva: true,
        relogioConectado: true,
        instrucoes: {
            enviarAlerta: "Para enviar alerta de emergência: pressione o botão oculto 3 vezes consecutivas",
            cancelarAlerta: "Para cancelar um alerta: pressione e segure o botão por 3 segundos"
        }
    }
};

// Current screen state
let currentScreen = 'home';
let alertActive = false;

// Initialize app
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    updateTime();
    setInterval(updateTime, 1000);
});

function initializeApp() {
    renderContacts();
    renderHistory();
    loadConfigurations();
    // updateConnectionStatus(); // Esta função agora será controlada pelo BLE
    
    // Vamos forçar o status inicial para "Desconectado"
    appData.configuracoes.relogioConectado = false;
    updateConnectionStatus();
}

// Screen Navigation
function showScreen(screenName) {
    // Hide all screens
    const screens = document.querySelectorAll('.screen');
    screens.forEach(screen => screen.classList.remove('active'));
    
    // Show target screen
    const targetScreen = document.getElementById(screenName);
    if (targetScreen) {
        targetScreen.classList.add('active');
    }
    
    // Update navigation
    updateNavigation(screenName);
    currentScreen = screenName;
}

function updateNavigation(activeScreen) {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.classList.remove('active');
        if (item.getAttribute('data-screen') === activeScreen) {
            item.classList.add('active');
        }
    });
}

// Time Display
function updateTime() {
    const now = new Date();
    const timeString = now.toLocaleTimeString('pt-BR', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: false 
    });
    
    const dateString = now.toLocaleDateString('pt-BR', { 
        weekday: 'long', 
        day: '2-digit', 
        month: 'short',
        year: 'numeric'
    });
    
    const timeElement = document.querySelector('.current-time');
    const dateElement = document.querySelector('.current-date');
    
    if (timeElement) timeElement.textContent = timeString;
    if (dateElement) dateElement.textContent = dateString.charAt(0).toUpperCase() + dateString.slice(1);
}

// Connection Status
function updateConnectionStatus() {
    const bluetoothIcon = document.querySelector('.bluetooth-icon');
    const statusText = document.querySelector('.status-text');
    
    if (appData.configuracoes.relogioConectado) {
        bluetoothIcon.classList.add('connected');
        bluetoothIcon.classList.remove('disconnected');
        statusText.textContent = 'Conectado';
    } else {
        bluetoothIcon.classList.add('disconnected');
        bluetoothIcon.classList.remove('connected');
        statusText.textContent = 'Desconectado';
    }
}

// Contact Management
function renderContacts() {
    const contactsList = document.getElementById('contactsList');
    if (!contactsList) return;
    
    contactsList.innerHTML = '';
    
    appData.contatos.forEach(contato => {
        const contactItem = document.createElement('div');
        contactItem.className = 'contact-item';
        contactItem.innerHTML = `
            <div class="contact-info">
                <div class="contact-name">${contato.nome}</div>
                <div class="contact-phone">${contato.telefone}</div>
                <span class="contact-status ${contato.temApp ? 'has-app' : 'no-app'}">
                    ${contato.temApp ? 'App instalado' : 'Apenas SMS'}
                </span>
            </div>
            <div class="contact-actions">
                <button class="action-btn" onclick="removeContact(${contato.id})" title="Remover">
                    <span class="material-icons">delete</span>
                </button>
            </div>
        `;
        contactsList.appendChild(contactItem);
    });
}

function showAddContactModal() {
    const modal = document.getElementById('addContactModal');
    modal.classList.remove('hidden');
}

function hideAddContactModal() {
    const modal = document.getElementById('addContactModal');
    modal.classList.add('hidden');
    
    // Clear form
    document.getElementById('contactName').value = '';
    document.getElementById('contactPhone').value = '';
}

function addContact() {
    const name = document.getElementById('contactName').value.trim();
    const phone = document.getElementById('contactPhone').value.trim();
    
    if (!name || !phone) {
        alert('Por favor, preencha todos os campos.');
        return;
    }
    
    // Validate phone format
    const phoneRegex = /^\(\d{2}\)\s\d{4,5}-\d{4}$/;
    if (!phoneRegex.test(phone)) {
        alert('Formato de telefone inválido. Use: (11) 99999-9999');
        return;
    }
    
    const newContact = {
        id: Math.max(...(appData.contatos.length > 0 ? appData.contatos.map(c => c.id) : [0])) + 1,
        nome: name,
        telefone: phone,
        temApp: Math.random() > 0.5 // Random for demonstration
    };
    
    appData.contatos.push(newContact);
    renderContacts();
    hideAddContactModal();
}

function removeContact(contactId) {
    if (confirm('Deseja remover este contato?')) {
        appData.contatos = appData.contatos.filter(c => c.id !== contactId);
        renderContacts();
    }
}

// History Management
function renderHistory() {
    const historyList = document.getElementById('historyList');
    if (!historyList) return;
    
    historyList.innerHTML = '';
    
    if (appData.historico.length === 0) {
        historyList.innerHTML = '<p style="text-align: center; color: var(--color-text-secondary); padding: var(--space-32);">Nenhum alerta registrado</p>';
        return;
    }
    
    appData.historico.forEach(alerta => {
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        
        const date = new Date(alerta.data + 'T' + alerta.hora);
        const formattedDate = date.toLocaleDateString('pt-BR', { 
            day: '2-digit', 
            month: '2-digit', 
            year: 'numeric' 
        });
        
        historyItem.innerHTML = `
            <div class="history-header">
                <div class="history-date">${formattedDate}</div>
                <div class="history-time">${alerta.hora}</div>
            </div>
            <div class="history-location">
                <span class="material-icons">location_on</span>
                <span>${alerta.endereco}</span>
            </div>
            <div class="history-contacts">
                ${alerta.contatosNotificados} contato(s) notificado(s)
            </div>
        `;
        
        historyList.appendChild(historyItem);
    });
}

// Configuration Management
function loadConfigurations() {
    const mensagemInput = document.getElementById('mensagemPadrao');
    const vibracaoSlider = document.getElementById('vibracao');
    const geolocalizacaoToggle = document.getElementById('geolocalizacao');
    
    if (mensagemInput) {
        mensagemInput.value = appData.configuracoes.mensagemPadrao;
        mensagemInput.addEventListener('input', function() {
            appData.configuracoes.mensagemPadrao = this.value;
        });
    }
    
    if (vibracaoSlider) {
        vibracaoSlider.value = appData.configuracoes.intensidadeVibracao;
        updateSliderValue();
        
        vibracaoSlider.addEventListener('input', function() {
            appData.configuracoes.intensidadeVibracao = parseInt(this.value);
            updateSliderValue();
        });
    }
    
    if (geolocalizacaoToggle) {
        geolocalizacaoToggle.checked = appData.configuracoes.geolocalizacaoAtiva;
        geolocalizacaoToggle.addEventListener('change', function() {
            appData.configuracoes.geolocalizacaoAtiva = this.checked;
        });
    }
}

function updateSliderValue() {
    const slider = document.getElementById('vibracao');
    const valueDisplay = document.querySelector('.slider-value');
    if (slider && valueDisplay) {
        valueDisplay.textContent = slider.value + '%';
    }
}

// Alert System
function simularAlerta() {
    if (alertActive) {
        alert('Já existe um alerta ativo!');
        return;
    }
    
    // Simulate button clicks (3 clicks for alert)
    showClickFeedback();
    
    setTimeout(() => {
        alertActive = true;
        showAlertModal();
        addToHistory();
    }, 1000);
}

function showClickFeedback() {
    // Visual feedback for button simulation
    // Verifica se o evento existe e tem um alvo
    if (event && event.target) {
        const button = event.target.closest('.emergency-card');
        if (button) {
            let clickCount = 0;
            const originalText = button.querySelector('h3').textContent;
            
            const clickInterval = setInterval(() => {
                clickCount++;
                button.querySelector('h3').textContent = `Clique ${clickCount}/3`;
                
                if (clickCount >= 3) {
                    clearInterval(clickInterval);
                    button.querySelector('h3').textContent = 'Enviando...';
                    
                    setTimeout(() => {
                        button.querySelector('h3').textContent = originalText;
                    }, 2000);
                }
            }, 300);
        }
    }
}

function showAlertModal() {
    const modal = document.getElementById('alertModal');
    const notifiedList = document.getElementById('notifiedList');
    const locationElement = document.getElementById('currentLocation');
    
    // Populate notified contacts
    notifiedList.innerHTML = '';
    appData.contatos.forEach(contato => {
        const item = document.createElement('div');
        item.className = 'notified-item';
        item.innerHTML = `
            <span class="material-icons">${contato.temApp ? 'smartphone' : 'sms'}</span>
            <span>${contato.nome} - ${contato.telefone}</span>
        `;
        notifiedList.appendChild(item);
    });
    
    // Simulate getting location
    if (appData.configuracoes.geolocalizacaoAtiva) {
        locationElement.textContent = 'Obtendo localização...'; // Reset
        setTimeout(() => {
            // Tenta obter a localização real
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(function(position) {
                    locationElement.textContent = `Lat: ${position.coords.latitude.toFixed(5)}, Lon: ${position.coords.longitude.toFixed(5)}`;
                }, function() {
                    locationElement.textContent = 'Não foi possível obter a localização.';
                });
            } else {
                locationElement.textContent = 'Geolocalização não suportada.';
            }
        }, 1500);
    } else {
        locationElement.textContent = 'Geolocalização desabilitada';
    }
    
    modal.classList.remove('hidden');
}

function cancelarAlerta() {
    if (!alertActive) return;
    
    // Simulate hold for 3 seconds
    // Verifica se o evento existe e tem um alvo
    if (event && event.target) {
        const button = event.target;
        const originalText = button.textContent;
        
        button.textContent = 'Segure por 3 segundos...';
        button.style.background = '#ff9800';
        button.disabled = true;
        
        let countdown = 3;
        const countdownInterval = setInterval(() => {
            countdown--;
            button.textContent = `Segurando... ${countdown}s`;
            
            if (countdown <= 0) {
                clearInterval(countdownInterval);
                button.textContent = 'Alerta Cancelado!';
                button.style.background = '#4caf50';
                
                setTimeout(() => {
                    hideAlertModal();
                    button.textContent = originalText;
                    button.style.background = '#ff4444';
                    button.disabled = false;
                    alertActive = false;
                }, 1500);
            }
        }, 1000);
    }
}

function hideAlertModal() {
    const modal = document.getElementById('alertModal');
    modal.classList.add('hidden');
}

function addToHistory() {
    const now = new Date();
    const newAlert = {
        id: Math.max(...(appData.historico.length > 0 ? appData.historico.map(h => h.id) : [0])) + 1,
        data: now.toISOString().split('T')[0],
        hora: now.toTimeString().split(' ')[0].substring(0, 5),
        endereco: 'Localização atual (simulada)',
        contatosNotificados: appData.contatos.length,
        latitude: -23.550520,
        longitude: -46.633308
    };
    
    appData.historico.unshift(newAlert);
    if (currentScreen === 'historico') {
        renderHistory();
    }
}

// About Modal
function showAboutModal() {
    const modal = document.getElementById('aboutModal');
    modal.classList.remove('hidden');
}

function hideAboutModal() {
    const modal = document.getElementById('aboutModal');
    modal.classList.add('hidden');
}

// Phone number formatting
document.addEventListener('input', function(event) {
    if (event.target.id === 'contactPhone') {
        let value = event.target.value.replace(/\D/g, '');
        
        if (value.length <= 11) {
            value = value.replace(/(\d{2})(\d)/, '($1) $2');
            value = value.replace(/(\d{4})(\d)/, '$1-$2');
            value = value.replace(/(\d{4})-(\d)(\d{4})/, '$1$2-$3');
            event.target.value = value;
        }
    }
});

// Modal click outside to close
document.addEventListener('click', function(event) {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        if (event.target === modal) {
            modal.classList.add('hidden');
            if (modal.id === 'alertModal') {
                alertActive = false;
            }
        }
    });
});

// Keyboard shortcuts
document.addEventListener('keydown', function(event) {
    if (event.key === 'Escape') {
        const activeModal = document.querySelector('.modal:not(.hidden)');
        if (activeModal) {
            activeModal.classList.add('hidden');
            if (activeModal.id === 'alertModal') {
                alertActive = false;
            }
        }
    }
});

// Vibration simulation
function simulateVibration() {
    if (navigator.vibrate) {
        const intensity = appData.configuracoes.intensidadeVibracao;
        const duration = Math.floor(intensity * 5); // Convert percentage to milliseconds
        navigator.vibrate(duration);
    } else {
        // Visual feedback for devices without vibration
        document.body.style.animation = 'shake 0.5s';
        setTimeout(() => {
            document.body.style.animation = '';
        }, 500);
    }
}

// Add CSS for shake animation
const style = document.createElement('style');
style.textContent = `
    @keyframes shake {
        0%, 20%, 40%, 60%, 80%, 100% {
            transform: translateX(0);
        }
        10%, 30%, 50%, 70%, 90% {
            transform: translateX(-2px);
        }
    }
`;
document.head.appendChild(style);

// Touch gestures for mobile
let touchStartY = 0;
let touchEndY = 0;

document.addEventListener('touchstart', function(event) {
    touchStartY = event.changedTouches[0].screenY;
});

document.addEventListener('touchend', function(event) {
    touchEndY = event.changedTouches[0].screenY;
    handleSwipe();
});

function handleSwipe() {
    const swipeThreshold = 50;
    const diff = touchStartY - touchEndY;
    
    if (Math.abs(diff) > swipeThreshold) {
        if (diff > 0) {
            // Swipe up - could add functionality here
        } else {
            // Swipe down - could add functionality here
        }
    }
}

// Intersection Observer for smooth animations
const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -10px 0px'
};

const observer = new IntersectionObserver(function(entries) {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.style.opacity = '1';
            entry.target.style.transform = 'translateY(0)';
        }
    });
}, observerOptions);

// Observe cards and items for animation
document.addEventListener('DOMContentLoaded', function() {
    const animatedElements = document.querySelectorAll('.feature-card, .contact-item, .history-item');
    animatedElements.forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(20px)';
        el.style.transition = 'all 0.3s ease-out';
        observer.observe(el);
    });
});

// Error handling
window.addEventListener('error', function(event) {
    console.error('Erro na aplicação:', event.error);
});


// --- MUDANÇA IMPORTANTE AQUI ---
// Comentamos o registro do Service Worker que estava causando o erro 404
/*
if ('serviceWorker' in navigator) {
    window.addEventListener('load', function() {
        navigator.serviceWorker.register('/sw.js')
            .then(function(registration) {
                console.log('SW registered: ', registration);
            })
            .catch(function(registrationError) {
                console.log('SW registration failed: ', registrationError);
            });
    });
}
*/
// --- FIM DA MUDANÇA ---


// Export functions for global access
window.showScreen = showScreen;
window.showAddContactModal = showAddContactModal;
window.hideAddContactModal = hideAddContactModal;
window.addContact = addContact;
window.removeContact = removeContact;
window.simularAlerta = simularAlerta;
window.cancelarAlerta = cancelarAlerta;
window.showAboutModal = showAboutModal;
window.hideAboutModal = hideAboutModal;
