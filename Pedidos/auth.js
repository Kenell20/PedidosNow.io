document.addEventListener('DOMContentLoaded', () => {
    // Inicializar Firebase
    const auth = firebase.auth();

    // Elementos de la UI
    const loginFormContainer = document.getElementById('login-form-container');
    const registerFormContainer = document.getElementById('register-form-container');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const loginEmail = document.getElementById('login-email');
    const loginPassword = document.getElementById('login-password');
    const registerEmail = document.getElementById('register-email');
    const registerPassword = document.getElementById('register-password');
    const showRegisterLink = document.getElementById('show-register-link');
    const showLoginLink = document.getElementById('show-login-link');

    // Muestra el formulario de registro y oculta el de inicio de sesión
    showRegisterLink.addEventListener('click', (e) => {
        e.preventDefault();
        loginFormContainer.style.display = 'none';
        registerFormContainer.style.display = 'block';
    });

    // Muestra el formulario de inicio de sesión y oculta el de registro
    showLoginLink.addEventListener('click', (e) => {
        e.preventDefault();
        loginFormContainer.style.display = 'block';
        registerFormContainer.style.display = 'none';
    });
    
    // --- LÓGICA DE AUTENTICACIÓN CON FIREBASE ---

    // Evento para el inicio de sesión
    loginForm.addEventListener('submit', (e) => {
        e.preventDefault(); // Evita que la página se recargue
        const email = loginEmail.value;
        const password = loginPassword.value;

        // --- CAMBIO PARA CERRAR LA SESIÓN AL CERRAR EL NAVEGADOR ---
        // 1. Establece la persistencia de la sesión a 'SESSION'
        auth.setPersistence(firebase.auth.Auth.Persistence.SESSION)
            .then(() => {
                // 2. Inicia sesión después de establecer la persistencia
                return auth.signInWithEmailAndPassword(email, password);
            })
            .then(userCredential => {
                // Inicio de sesión exitoso
                alert("¡Inicio de sesión exitoso!");
                // Redirige al usuario a la página principal
                window.location.href = 'index.html'; 
            })
            .catch(error => {
                // Error al iniciar sesión
                alert("Error al iniciar sesión: " + error.message);
            });
    });

    // Evento para el registro de usuario
    registerForm.addEventListener('submit', (e) => {
        e.preventDefault(); // Evita que la página se recargue
        const email = registerEmail.value;
        const password = registerPassword.value;
        
        // El registro de usuarios no necesita cambiar la persistencia
        auth.createUserWithEmailAndPassword(email, password)
            .then(userCredential => {
                // Registro exitoso
                alert("¡Registro exitoso! Ahora puedes iniciar sesión.");
                // Oculta el formulario de registro y muestra el de inicio de sesión
                loginFormContainer.style.display = 'block';
                registerFormContainer.style.display = 'none';
            })
            .catch(error => {
                // Error al registrarse
                alert("Error al registrarse: " + error.message);
            });
    });
});