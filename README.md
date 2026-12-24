# ShopEase E-Commerce Platform

ShopEase is a full-stack e-commerce application built using the MERN Stack. It consists of a Backend API, Customer Storefront, and Admin Dashboard.

## Prerequisites

- Node.js and npm
- MongoDB or MongoDB Atlas
- Gmail App Password for email OTP verification

## 1. Install Dependencies

Run the following commands from the project root directory.

### Backend

```bash
cd shopease-backend
npm install
```

### Customer Frontend

```bash
cd ../shopease-frontend
npm install
```

### Admin Frontend

```bash
cd ../shop-admin-frontend
npm install
```

## 2. Configure Environment Variables

Create a `.env` file in each application folder.

### Backend (`shopease-backend/.env`)

```env
PORT=5000
NODE_ENV=development

MONGO_URI=your_mongodb_connection_string

JWT_SECRET=your_jwt_secret
JWT_EXPIRE=7d
JWT_ADMIN_SECRET=your_admin_jwt_secret
ADMIN_SESSION_TTL_MINUTES=60

OTP_SECRET=your_otp_secret

EMAIL_USER=your_gmail@gmail.com
EMAIL_PASS=your_gmail_app_password

CLIENT_URL=http://localhost:5173
ADMIN_URL=http://localhost:5174
```

### Customer Frontend (`shopease-frontend/.env`)

```env
VITE_API_URL=/api
```

### Admin Frontend (`shop-admin-frontend/.env`)

```env
VITE_API_URL=/api
```

## 3. Create Admin Account

Run the following command from the project root:

```bash
cd shopease-backend
npm run create-admin -- admin@example.com StrongPass123 "ShopEase Admin"
```

Replace the example email and password with your own credentials. Use a valid email address for OTP verification.

## 4. Run the Project

Open three separate terminals from the project root directory.

### Terminal 1: Backend

```bash
cd shopease-backend
npm run dev
```

### Terminal 2: Customer Frontend

```bash
cd shopease-frontend
npm run dev
```

### Terminal 3: Admin Frontend

```bash
cd shop-admin-frontend
npm run dev
```

## 5. Access the Application

| Application | URL |
| --- | --- |
| Backend API | http://localhost:5000 |
| Customer Storefront | http://localhost:5173 |
| Admin Dashboard | http://localhost:5174 |

## Important Notes

- Make sure MongoDB is connected.
- Keep all three terminals running.
- Use a valid Gmail App Password for OTP verification.
- Never commit `.env` files or secret credentials to GitHub.