# NEXORA CRM

NEXORA CRM is an enterprise-grade full-stack Customer Relationship Management application built on a React + TypeScript frontend and a Java 21 + Spring Boot backend with PostgreSQL persistence.

## Overview

This project is structured in phases and currently contains the Phase 1 foundation:

- Spring Boot backend with security, JWT, API base config, Swagger, and migration-ready schema
- React + Vite + TypeScript frontend shell with enterprise dashboard layout
- Tailwind-based design system
- Environment examples and project scaffolding for further module development

## Technology Stack

### Frontend 
- React
- TypeScript
- Vite
- React Router
- Tailwind CSS
- TanStack Query
- Zustand
- Axios
- React Hook Form
- Zod
- Recharts
- Lucide React
- date-fns
- TanStack Table

### Backend
- Java 21
- Spring Boot 3.3.x
- Spring Web
- Spring Security
- Spring Data JPA
- PostgreSQL
- Flyway
- JWT
- BCrypt
- Spring Mail
- OpenAPI / Swagger

## Folder Structure

```text
CRM/
├── backend/
│   ├── .env.example
│   ├── pom.xml
│   └── src/
│       ├── main/
│       │   ├── java/com/nexora/crm/
│       │   │   ├── auth/
│       │   │   ├── common/
│       │   │   ├── config/
│       │   │   ├── dashboard/
│       │   │   ├── security/
│       │   │   └── NexoraCrmApplication.java
│       │   └── resources/
│       │       ├── application.yml
│       │       └── db/migration/
│       │           ├── V1__initial_schema.sql
│       │           └── V2__seed_roles_and_permissions.sql
├── frontend/
│   ├── .env.example
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── src/
│       ├── App.tsx
│       ├── index.css
│       └── main.tsx
├── .gitignore
├── docker-compose.yml
├── README.md
└── .env.example
```

## Prerequisites

- Java 21+
- Maven 3.9+
- Node.js 18+
- npm 9+
- PostgreSQL 15+

## Environment Setup

Create local environment files based on the examples and update values as needed.

### Backend
Copy:

```powershell
cd backend
Copy-Item .env.example .env
```

### Frontend
Copy:

```powershell
cd frontend
Copy-Item .env.example .env
```

## Run Backend

```powershell
cd backend
$env:JAVA_HOME = "C:\Program Files\Java\jdk-25.0.2"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
./mvnw spring-boot:run
```

If Maven Wrapper is not present, use:

```powershell
cd backend
& "$HOME\maven\apache-maven-3.9.9\bin\mvn.cmd" spring-boot:run
```

## Run Frontend

```powershell
cd frontend
npm install
npm run dev
```

## Docker

```powershell
docker compose up --build
```

## Swagger

Once the backend is running, open:

```text
http://localhost:8080/swagger-ui/index.html
```

## Development Notes

- The default development account is not fully seeded yet; the Phase 1 backend provides the base security and route structure.
- Database migrations are in place for roles and permissions.
- Frontend uses a professional neutral enterprise theme without glow effects.

## Next Phase

The next implementation stage is the authentication flow, protected routes, role/permission management, and CRM entities such as leads, contacts, and companies.

## Production Notes

- Never expose secrets in code.
- Use environment variables for JWT, database, and mail credentials.
- Use a managed PostgreSQL instance for production deployments.
