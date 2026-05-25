# Food Token & Payment Collection

A complete Next.js platform to manage weekly meals for employees, collect UTR references for UPI payments, and export CSV reports for HR.

## 🚀 How to Run Locally

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Configure Environment**
   Duplicate `.env.example` to `.env` and fill in your details:
   ```env
   DATABASE_URL="file:./dev.db"
   NEXT_PUBLIC_UPI_ID="your_upi_id@bank"
   NEXT_PUBLIC_HR_NAME="John Doe"
   ADMIN_PASSWORD="HR@POP"
   ```

3. **Initialize the Database**
   ```bash
   npx prisma generate
   npx prisma migrate dev
   ```

4. **Start the Development Server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000)

## 🌐 Hosting Online (Production)

If you plan to host this online (like on **Render**, **Railway**, or **Vercel**), please read carefully:

### Serverless vs Persistent SQLite
This project currently uses **SQLite** (`dev.db`). 
If you host this to standard **Vercel**, the database will wipe clean frequently because Vercel uses ephemeral serverless functions. 

**Recommended Deployment Approaches:**

1. **Deploy on Render / Railway (Easiest for SQLite)**:
   - Create a Web Service.
   - Attach a persistent "Disk" to your service and mount it where the database lives (e.g., `/data`).
   - Change your `DATABASE_URL` to point to the persistent disk path: `DATABASE_URL="file:/data/prod.db"`.
   - The build command `npm run build` is already configured in `package.json` to generate the Prisma client, deploy migrations securely (`prisma migrate deploy`), and build the Next.js app.

2. **Host on Vercel (Requires a Cloud Postgres Database)**:
   If you strongly prefer Vercel, you need a free Postgres database like **Supabase**, **Neon**, or **Vercel Postgres**.
   - Change your provider in `prisma/schema.prisma` from `sqlite` to `postgresql`.
   - Update `DATABASE_URL` in `.env` to the remote Postgres URL.
   - Remove the `adapter-better-sqlite3` from `src/lib/prisma.ts`.

## 📁 Pushing to GitHub
All unnecessary files (like `/node_modules` and `.next`) and sensitive files (like `.env` and `*.db`) are already ignored in `.gitignore`. 
You can directly drag-and-drop this folder into a new GitHub repository or use GitHub Desktop to upload it safely!
