document.addEventListener('DOMContentLoaded', () => {
    // Inicializar Firebase
    const auth = firebase.auth();
    const db = firebase.firestore();
    const rtdb = firebase.database(); // Inicializa Realtime Database

    // Elementos de la UI
    const loggedInContent = document.getElementById('logged-in-content');
    const adminPanel = document.getElementById('admin-panel');
    const logoutBtn = document.getElementById('logout-btn');
    const logoutBtnAdmin = document.getElementById('logout-btn-admin');
    const welcomeMessage = document.getElementById('welcome-message');
    const sendOrderBtn = document.getElementById('send-order-btn');
    const addToCartButtons = document.querySelectorAll('.add-to-cart-btn');
    const cartItemsList = document.getElementById('cart-items');
    const cartTotalElement = document.getElementById('cart-total');
    const ordersList = document.getElementById('orders-list');
    const totalRevenueElement = document.querySelector('#total-revenue span');
    
    // Elemento para la lista de usuarios
    const usersStatusList = document.getElementById('users-status-list');

    let cart = [];
    let total = 0;

    // --- NUEVAS FUNCIONES PARA EL ESTADO ONLINE/OFFLINE ---

    const setUserOnlineStatus = (userId, userEmail) => {
        // Obtenemos una referencia al estado del usuario en Realtime Database
        const userStatusDatabaseRef = rtdb.ref('/users/' + userId);

        // Agregamos un oyente onDisconnect que actualizará el estado a 'offline'
        userStatusDatabaseRef.onDisconnect().set({
            state: 'offline',
            last_seen: firebase.database.ServerValue.TIMESTAMP
        });

        // Actualizamos el estado a 'online'
        userStatusDatabaseRef.set({
            state: 'online',
            last_seen: firebase.database.ServerValue.TIMESTAMP,
            email: userEmail
        });
    };

    const setUserOfflineStatus = (userId) => {
        const userStatusDatabaseRef = rtdb.ref('/users/' + userId);
        userStatusDatabaseRef.set({
            state: 'offline',
            last_seen: firebase.database.ServerValue.TIMESTAMP
        });
    };

    // --- Lógica para manejar el estado del usuario (logueado/no logueado) ---
    auth.onAuthStateChanged(user => {
        if (user) {
            // Usuario logueado
            
            // Establece el estado de conexión
            setUserOnlineStatus(user.uid, user.email);

            db.collection('admins').doc(user.uid).get().then(doc => {
                if (doc.exists) {
                    // Es administrador
                    adminPanel.style.display = 'block';
                    loggedInContent.style.display = 'none';
                    loadAdminOrders();
                    loadUsersStatus(); // Carga el estado de los usuarios
                } else {
                    // No es administrador, es un cliente normal
                    adminPanel.style.display = 'none';
                    loggedInContent.style.display = 'block';
                    welcomeMessage.textContent = `¡Bienvenido, ${user.email}!`;
                }
            }).catch(error => {
                console.error("Error al verificar rol de admin: ", error);
                adminPanel.style.display = 'none';
                loggedInContent.style.display = 'block';
                welcomeMessage.textContent = `¡Bienvenido, ${user.email}!`;
            });
            
        } else {
            // Usuario NO logueado, redirigir a la página de autenticación
            window.location.href = 'auth.html'; 
        }
    });

    // --- Lógica de la interfaz (cerrar sesión) ---
    logoutBtn.addEventListener('click', () => {
        setUserOfflineStatus(auth.currentUser.uid);
        auth.signOut();
    });

    logoutBtnAdmin.addEventListener('click', () => {
        setUserOfflineStatus(auth.currentUser.uid);
        auth.signOut();
    });

    // --- Lógica del cliente (carrito y pedidos) ---
    const updateCartUI = () => {
        cartItemsList.innerHTML = '';
        total = 0;
        if (cart.length === 0) {
            cartItemsList.innerHTML = '<li>El carrito está vacío.</li>';
        } else {
            cart.forEach(item => {
                const li = document.createElement('li');
                li.textContent = `${item.nombre} - $${item.precio.toFixed(2)}`;
                cartItemsList.appendChild(li);
                total += item.precio;
            });
        }
        cartTotalElement.textContent = `Total: $${total.toFixed(2)}`;
    };

    const sendOrder = () => {
        if (cart.length === 0) {
            alert("No puedes enviar un pedido vacío.");
            return;
        }
        const user = auth.currentUser;
        if (!user) {
            alert("Debes iniciar sesión para enviar un pedido.");
            return;
        }

        const userAddress = document.getElementById('user-address').value;
        if (userAddress.trim() === '') {
            alert("Por favor, ingresa tu dirección de envío.");
            return;
        }

        const newOrder = {
            userId: user.uid,
            userEmail: user.email,
            items: cart,
            total: total,
            address: userAddress,
            status: 'Pendiente', 
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        };

        db.collection('orders').add(newOrder)
            .then(() => {
                alert("¡Pedido enviado con éxito!");
                cart = []; 
                updateCartUI();
                document.getElementById('user-address').value = '';
            })
            .catch(error => {
                console.error("Error al enviar el pedido: ", error);
                alert("Hubo un error al enviar tu pedido. Inténtalo de nuevo.");
            });
    };

    addToCartButtons.forEach(button => {
        button.addEventListener('click', (event) => {
            const nombre = event.target.dataset.nombre;
            const precio = parseFloat(event.target.dataset.precio);
            cart.push({ nombre, precio });
            updateCartUI();
        });
    });

    sendOrderBtn.addEventListener('click', sendOrder);

    // --- Lógica del administrador (ver y eliminar pedidos) ---

    const loadAdminOrders = () => {
        db.collection('orders').orderBy('timestamp', 'desc').onSnapshot(snapshot => {
            ordersList.innerHTML = '';
            let totalRevenue = 0;
            
            if (snapshot.empty) {
                ordersList.innerHTML = '<p>No hay pedidos pendientes.</p>';
            } else {
                snapshot.forEach(doc => {
                    const order = doc.data();
                    const orderId = doc.id;
                    
                    totalRevenue += order.total;
                    
                    const div = document.createElement('div');
                    div.className = 'order-card';
                    let itemsHtml = order.items.map(item => `<li>${item.nombre} - $${item.precio.toFixed(2)}</li>`).join('');
                    div.innerHTML = `
                        <h3>Pedido de ${order.userEmail}</h3>
                        <p><strong>ID de Pedido:</strong> ${orderId}</p>
                        <p><strong>Estado:</strong> ${order.status}</p>
                        <p><strong>Dirección:</strong> ${order.address || 'No especificada'}</p>
                        <ul>${itemsHtml}</ul>
                        <p><strong>Total:</strong> $${order.total.toFixed(2)}</p>
                        <p><strong>Fecha:</strong> ${new Date(order.timestamp.seconds * 1000).toLocaleString()}</p>
                        <div class="order-actions">
                            <button class="update-status-btn" data-order-id="${orderId}" data-current-status="${order.status}">Actualizar Estado</button>
                            <button class="delete-order-btn" data-order-id="${orderId}">Eliminar</button>
                        </div>
                    `;
                    ordersList.appendChild(div);
                });
                
                totalRevenueElement.textContent = `C$${totalRevenue.toFixed(2)}`;

                document.querySelectorAll('.update-status-btn').forEach(button => {
                    button.addEventListener('click', (event) => {
                        const orderId = event.target.dataset.orderId;
                        const currentStatus = event.target.dataset.current-status;
                        updateOrderStatus(orderId, currentStatus);
                    });
                });
                
                document.querySelectorAll('.delete-order-btn').forEach(button => {
                    button.addEventListener('click', (event) => {
                        const orderId = event.target.dataset.orderId;
                        deleteOrder(orderId);
                    });
                });
            }
        });
    };

    const updateOrderStatus = (orderId, currentStatus) => {
        const newStatus = prompt(`Cambiar estado del pedido ${orderId} (actual: ${currentStatus}). Ingresa nuevo estado (Ej: En preparación, Enviado, Entregado):`);
        if (newStatus && newStatus.trim() !== '') {
            db.collection('orders').doc(orderId).update({ status: newStatus.trim() })
                .then(() => {
                    alert(`Estado del pedido ${orderId} actualizado a "${newStatus}"`);
                })
                .catch(error => {
                    console.error("Error al actualizar estado: ", error);
                    alert("No se pudo actualizar el estado del pedido.");
                });
        }
    };

    const deleteOrder = (orderId) => {
        if (confirm('¿Estás seguro de que quieres eliminar este pedido? Esta acción no se puede deshacer.')) {
            db.collection('orders').doc(orderId).delete()
                .then(() => {
                    alert(`El pedido ${orderId} ha sido eliminado.`);
                })
                .catch(error => {
                    console.error("Error al eliminar el pedido: ", error);
                    alert("No se pudo eliminar el pedido.");
                });
        }
    };

    // --- NUEVA LÓGICA: CARGAR EL ESTADO DE LOS USUARIOS EN EL ADMIN PANEL ---
    const loadUsersStatus = () => {
        rtdb.ref('/users').on('value', (snapshot) => {
            usersStatusList.innerHTML = '';
            if (snapshot.exists()) {
                const users = snapshot.val();
                for (const userId in users) {
                    const user = users[userId];
                    const li = document.createElement('li');
                    
                    const statusClass = user.state === 'online' ? 'status-online' : 'status-offline';
                    const statusText = user.state === 'online' ? 'Activo' : 'Inactivo';
                    const lastSeenTime = new Date(user.last_seen).toLocaleString();

                    li.innerHTML = `
                        <strong>${user.email || 'Usuario sin correo'}</strong> - 
                        <span class="${statusClass}">${statusText}</span>
                        <br><small>Visto por última vez: ${lastSeenTime}</small>
                    `;
                    usersStatusList.appendChild(li);
                }
            } else {
                usersStatusList.innerHTML = '<li>No hay usuarios conectados.</li>';
            }
        });
    };
    
    // Finalmente, carga el UI del carrito al iniciar
    updateCartUI();
});