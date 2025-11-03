const IDENTIFIER_REGEX = /^[a-zA-Z0-9_]+$/;

function getIdentifier(envKey, fallback) {
  const value = process.env[envKey] || fallback;
  if (!IDENTIFIER_REGEX.test(value)) {
    throw new Error(`Invalid identifier for ${envKey}`);
  }
  return value;
}

function getOptionalIdentifier(envKey) {
  const value = process.env[envKey];
  if (!value) return null;
  if (!IDENTIFIER_REGEX.test(value)) {
    throw new Error(`Invalid identifier for ${envKey}`);
  }
  return value;
}

export const TABLES = {
  categories: getOptionalIdentifier('DB_TABLE_CATEGORIES') || 'categories',
  projectManagers: getIdentifier('DB_TABLE_PROJECT_MANAGERS', 'projects_managers'),
  inventory: getIdentifier('DB_TABLE_INVENTORY', 'inventory'),
  transactions: getIdentifier('DB_TABLE_TRANSACTIONS', 'transaction_details'),
  transactionItems: getIdentifier('DB_TABLE_TRANSACTION_ITEMS', 'transaction_product_details'),
  employees: getIdentifier('DB_TABLE_EMPLOYEES', 'user_info'),
  projectLocations: getOptionalIdentifier('DB_TABLE_PROJECT_LOCATIONS'),
};

export const DEFAULT_PAGE_SIZE = Number(process.env.DEFAULT_PAGE_SIZE || 50);

