# 🏥 Sistema de Citas Médicas e Integración de APIs

> Un sistema web robusto para la gestión de citas médicas, integrando servicios externos y persistencia híbrida (SQL + NoSQL).

![Status](https://img.shields.io/badge/Status-Activo-success)
![Node](https://img.shields.io/badge/Node.js-v18%2B-green)
![Express](https://img.shields.io/badge/Express-MVC-blue)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Relational_DB-336791)
![MongoDB](https://img.shields.io/badge/MongoDB-NoSQL-47A248)

## 📋 Descripción

Este proyecto es una aplicación web full-stack desarrollada bajo el patrón **MVC (Modelo-Vista-Controlador)**. Permite la gestión de citas médicas y cuenta con un módulo especializado que consume APIs externas para información de medicamentos, demostrando una arquitectura capaz de manejar múltiples fuentes de datos.

### Características Principales

*   **Gestión de Citas**: Sistema relacional para pacientes, médicos y citas.
*   **Integración de APIs**:
    *   **OpenFDA API**: Consumo de datos gubernamentales sobre medicamentos.
    *   **LibreTranslate**: Servicio de traducción para la información obtenida.
*   **Persistencia Híbrida**:
    *   **PostgreSQL**: Datos estructurados (Usuarios, Citas).
    *   **MongoDB**: Datos flexibles y cacheados de las APIs (Medicamentos).
*   **Seguridad**: Autenticación de sesiones y encriptación de contraseñas.

---

## 🛠️ Stack Tecnológico

| Categoría | Tecnología | Uso |
| :--- | :--- | :--- |
| **Backend** | Node.js, Express | Servidor y lógica de negocio (MVC). |
| **Frontend** | EJS, CSS | Renderizado de vistas en el servidor. |
| **Base de Datos SQL** | PostgreSQL | `pg`, `connect-pg-simple`. |
| **Base de Datos NoSQL** | MongoDB | `mongoose`. |
| **Cliente HTTP** | Axios | Consumo de APIs externas. |
| **Seguridad** | Bcrypt | Hashing de contraseñas. |

---

## 🚀 Instalación y Configuración

Sigue estos pasos para levantar el proyecto en tu entorno local.

### 1. Prerrequisitos
Asegúrate de tener instalado:
*   [Node.js](https://nodejs.org/) (v18 o superior)
*   [PostgreSQL](https://www.postgresql.org/) (Servicio corriendo en puerto 5432)
*   [MongoDB](https://www.mongodb.com/try/download/community) (Servicio corriendo en puerto 27017)

### 2. Clonar el repositorio
```bash
git clone <URL_DEL_REPOSITORIO>
cd sistema-citas
```

### 3. Instalar dependencias
```bash
npm install
```

### 4. Configurar Variables de Entorno
Copia el archivo de ejemplo y configura tus credenciales:
```bash
cp .env.example .env
```
Edita el archivo `.env` con tus datos reales:
```env
# Configuración del servidor
PORT=3000
SESSION_SECRET=tu_clave_super_secreta

# Base de Datos PostgreSQL
PG_HOST=localhost
PG_PORT=5432
PG_DATABASE=sistema_citas
PG_USER=postgres
PG_PASSWORD=tu_password_postgres

# Base de Datos MongoDB
MONGO_URI=mongodb://localhost:27017/sistema_citas_api

# APIs Externas
LIBRETRANSLATE_URL=http://localhost:5000/translate  # O URL pública si tienes una
```

### 5. Configurar Base de Datos
*   **PostgreSQL**: Crea la base de datos `sistema_citas` y ejecuta el script SQL proporcionado (si existe) o deja que el ORM/migraciones (si las hay) creen las tablas.
*   **MongoDB**: Se creará automáticamente al insertar el primer dato.

---

## ▶️ Ejecución

### Modo Desarrollo
Para ejecutar el servidor con reinicio automático (si tienes nodemon configurado o node --watch):
```bash
npm run dev
```

### Modo Producción
```bash
npm start
```

Accede a la aplicación en: `http://localhost:3000`

---

## 📂 Estructura del Proyecto

```
sistema-citas/
├── config/             # Configuraciones de BD y entorno
├── controllers/        # Lógica de las rutas (Controladores)
├── helpers/            # Funciones de utilidad
├── models/             # Esquemas de Mongoose y modelos SQL
│   └── nosql/          # Modelos específicos de MongoDB
├── routes/             # Definición de endpoints
├── services/           # Lógica de consumo de APIs externas
│   ├── openfda.service.js
│   └── translate.service.js
├── views/              # Plantillas EJS (Interfaz de usuario)
├── .env.example        # Plantilla de variables de entorno
├── server.js           # Punto de entrada de la aplicación
└── package.json        # Dependencias y scripts
```

---

## 🔌 API Endpoints (Módulo Medicamentos)

### Consumo y Búsqueda
*   **GET** `/api/medicamentos/buscar?query=aspirin`
    *   Busca en OpenFDA y muestra resultados preliminares.

### CRUD (Persistencia en MongoDB)
*   **POST** `/medicamentos` - Guardar medicamento seleccionado.
*   **GET** `/medicamentos` - Listar medicamentos guardados.
*   **PUT** `/medicamentos/:id` - Actualizar información local.
*   **DELETE** `/medicamentos/:id` - Eliminar de la base de datos.

### Servicios Adicionales
*   **POST** `/api/medicamentos/:id/traducir`
    *   Body: `{ "target": "es" }`
    *   Traduce las advertencias del medicamento usando LibreTranslate.

---

## 👥 Autores
*   **Cristian Leal** - *Desarrollo Inicial*
