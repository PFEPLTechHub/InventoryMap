# Inventory Geolocation Tracking

---

## 🧰 Tech Stack

| Technology     | Description                                 |
|----------------|---------------------------------------------|
| [React](https://reactjs.org/)           | Frontend UI library                        |
| [Vite](https://vitejs.dev/)             | Build tool for fast development            |
| [Leaflet](https://leafletjs.com/)       | Interactive map rendering                  |
| [OpenStreetMap](https://www.openstreetmap.org/) | Map data provider                          |
| [Esri](https://www.esri.com/)           | Satellite imagery provider                 |
| [Natural Earth](https://www.naturalearthdata.com/) | Geospatial vector data for boundaries     |
| [Icons8](https://icons8.com)            | Icons used in the UI                       |

## 🚀 Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   - Duplicate `env.example` and rename it to `.env` (used by the backend) and `.env.local` (used by Vite).
   - Update the values to match your MySQL instance and frontend origin. Example:
     ```env
     PORT=5000
     DB_HOST=localhost
     DB_USER=root
     DB_PASSWORD=root
     DB_NAME=inventory_db
     DB_CONN_LIMIT=10
     ALLOWED_ORIGINS=http://localhost:5173,https://your-ngrok-subdomain.ngrok-free.dev

     VITE_API_URL=http://localhost:5000
     ```

3. **Start the backend API**
   ```bash
   npm run server
   ```

4. **Start the Vite dev server** (in a separate terminal)
   ```bash
   npm run dev
   ```

   The Vite dev server proxies `/api/*` requests to `http://localhost:5000` by default.

## 🗄️ Database Expectations

The API assumes a MySQL database named `inventory_db` with the following tables. You can override table names via environment variables if needed:

| Env Variable                      | Default Table Name              | Purpose                                  |
|----------------------------------|---------------------------------|------------------------------------------|
| `DB_TABLE_CATEGORIES`            | `categories`                    | Project/category lookup used for names   |
| `DB_TABLE_PROJECT_MANAGERS`      | `projects_managers`             | Primary project list & coordinates       |
| `DB_TABLE_INVENTORY`             | `inventory`                     | Inventory assigned to each project       |
| `DB_TABLE_TRANSACTIONS`          | `transaction_details`           | Inventory transfer records               |
| `DB_TABLE_TRANSACTION_ITEMS`     | `transaction_product_details`   | Line items for each transaction          |
| `DB_TABLE_PROJECT_LOCATIONS`     | *(unset / optional)*            | Optional coordinates & metadata per project |
| `DB_TABLE_EMPLOYEES`             | `user_info`                     | Staff information per project            |

### Required Columns

The queries expect the following columns (or compatible aliases). Adjust the database or update the queries accordingly:

- **categories**: `category_id`, `category_name`
- **projects_managers**: `project_id`, `Projects`, `Address`, `STATE`, `lat`, `lng`
- **inventory**: `ProductID`, `project_id`, `Category`, `Name`, `Make`, `Model`, `Condition`, `Owner`, `Handover_Date`, `addItem_remarks`
- **transaction_details**: `Transaction_uid`, `EwayBillNo`, `Source`, `Destination`, `sender_uid`, `receiver_uid`, `Status`, `InitiationDate`, `CompletionDate`
- **transaction_product_details**: `Transaction_uid`, `ProductDetails_uid`, `ProductID`, `SenderCondition`, `SenderRemark`, `ReceiverCondition`, `ReceiverRemark`, `item_status`
- *(Optional)* **project_locations**: `project_id`, `name`, `city`, `state`, `lat`, `lng`
- *(Optional)* **user_info**: `userinfo_uid`, `Name`, `ID`, `TypeOfAccount`, `MailID`, `PhoneNo`, `project_id`

## 🌐 REST API

| Method | Endpoint                               | Description                                   |
|--------|----------------------------------------|-----------------------------------------------|
| GET    | `/api/health`                          | Database connectivity check                   |
| GET    | `/api/projects`                        | List projects with coordinates                |
| GET    | `/api/projects/:id/details`            | Inventory, transactions, and employees by id  |
| GET    | `/api/transactions`                    | Transaction summary for map overlays          |
| GET    | `/api/transactions/:transactionId`     | Detailed transaction with line items          |

The frontend consumes these endpoints to power the map markers, modal details, and transaction pages.

