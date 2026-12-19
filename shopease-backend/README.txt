SHOPEASE LEGACY JSON -> MONGODB MIGRATION

1) Copy this folder's data/db.json into your backend's data/db.json.
2) Copy scripts/importLegacyData.js into your backend's scripts/importLegacyData.js.
3) Confirm your backend .env contains a LOCAL MongoDB URI, for example:
   MONGO_URI=mongodb://127.0.0.1:27017/shopease
4) Make sure MongoDB Community Server is running.
5) Open a terminal in the backend folder and run:
   node scripts/importLegacyData.js
6) In MongoDB Compass, refresh the shopease database.

IMPORTANT:
- The script stops if any of its target collections already contain records. It does not delete existing data.
- Back up your database before migration.
- Passwords from the legacy JSON are hashed with bcrypt before being stored.
- The current backend schemas do not store a user's city/pincode as separate fields; these are appended to the address string.
- Order payment methods are normalized to ONLINE or COD; old order status values are mapped to the backend enum.
- This migration does not automatically update frontend API URLs; it only imports the old data.
