import { Router } from 'express';

import pool from '../db.js';
import { TABLES } from '../config.js';
import {
  mapProjectRow,
  mapInventoryRow,
  mapTransactionRow,
  mapTransactionItemRow,
  mapEmployeeRow,
} from '../utils/mappers.js';

const router = Router();

const hasEmployees = Boolean(TABLES.employees);

const employeesAggregate = hasEmployees
  ? `LEFT JOIN (
        SELECT project_id, COUNT(DISTINCT userinfo_uid) AS employeesCount
          FROM ${TABLES.employees}
      GROUP BY project_id
      ) AS emp ON emp.project_id = pm.project_id`
  : '';

const employeesCountSelect = hasEmployees
  ? 'COALESCE(emp.employeesCount, 0) AS employeesCount'
  : '0 AS employeesCount';

const transactionSenderSelect = hasEmployees ? 'sender_emp.Name AS senderName' : 'NULL AS senderName';
const transactionReceiverSelect = hasEmployees ? 'receiver_emp.Name AS receiverName' : 'NULL AS receiverName';
const transactionSenderJoin = hasEmployees
  ? `LEFT JOIN ${TABLES.employees} sender_emp ON (sender_emp.userinfo_uid = td.sender_uid OR sender_emp.ID = td.sender_uid)`
  : '';
const transactionReceiverJoin = hasEmployees
  ? `LEFT JOIN ${TABLES.employees} receiver_emp ON (receiver_emp.userinfo_uid = td.receiver_uid OR receiver_emp.ID = td.receiver_uid)`
  : '';
const transactionSourceSelect = TABLES.projectManagers
  ? `COALESCE(source_pm.Projects, td.Source) AS sourceName`
  : 'td.Source AS sourceName';
const transactionDestinationSelect = TABLES.projectManagers
  ? `COALESCE(destination_pm.Projects, td.Destination) AS destinationName`
  : 'td.Destination AS destinationName';
const transactionSourceJoin = TABLES.projectManagers
  ? `LEFT JOIN ${TABLES.projectManagers} source_pm ON source_pm.project_id = td.Source`
  : '';
const transactionDestinationJoin = TABLES.projectManagers
  ? `LEFT JOIN ${TABLES.projectManagers} destination_pm ON destination_pm.project_id = td.Destination`
  : '';

const inventorySummarySubquery = `
  SELECT
    i.project_id,
    COUNT(DISTINCT i.ProductID) AS inventoryCount,
    COUNT(DISTINCT td.Transaction_uid) AS transactionsCount
  FROM ${TABLES.inventory} i
  LEFT JOIN ${TABLES.transactionItems} tpd ON tpd.ProductID = i.ProductID
  LEFT JOIN ${TABLES.transactions} td ON td.Transaction_uid = tpd.Transaction_uid
  GROUP BY i.project_id
`;

const categoriesSubquery = `
  SELECT category_id, MAX(category_name) AS projectName
    FROM ${TABLES.categories}
GROUP BY category_id
`;

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        pm.project_id AS projectId,
        COALESCE(pm.Projects, cat.projectName) AS projectName,
        COALESCE(pm.Address, '') AS city,
        COALESCE(pm.STATE, '') AS state,
        pm.lat AS lat,
        pm.lng AS lng,
        COALESCE(inv.inventoryCount, 0) AS inventoryCount,
        COALESCE(inv.transactionsCount, 0) AS transactionsCount,
        ${employeesCountSelect}
      FROM ${TABLES.projectManagers} AS pm
      LEFT JOIN (${inventorySummarySubquery}) AS inv ON inv.project_id = pm.project_id
      LEFT JOIN (${categoriesSubquery}) AS cat ON cat.category_id = pm.project_id
      ${employeesAggregate}
      ORDER BY COALESCE(pm.Projects, cat.projectName, pm.project_id) ASC
    `);

    res.json(rows.map(mapProjectRow));
  } catch (error) {
    next(error);
  }
});

router.get('/:projectId/details', async (req, res, next) => {
  const projectId = Number(req.params.projectId);

  if (Number.isNaN(projectId)) {
    res.status(400).json({ message: 'Invalid project id' });
    return;
  }

  try {
    const [projectRows] = await pool.query(`
      SELECT
        pm.project_id AS projectId,
        COALESCE(pm.Projects, cat.projectName) AS projectName,
        COALESCE(pm.Address, '') AS city,
        COALESCE(pm.STATE, '') AS state,
        pm.lat AS lat,
        pm.lng AS lng,
        COALESCE(inv.inventoryCount, 0) AS inventoryCount,
        COALESCE(inv.transactionsCount, 0) AS transactionsCount,
        ${employeesCountSelect}
      FROM ${TABLES.projectManagers} AS pm
      LEFT JOIN (${inventorySummarySubquery}) AS inv ON inv.project_id = pm.project_id
      LEFT JOIN (${categoriesSubquery}) AS cat ON cat.category_id = pm.project_id
      ${employeesAggregate}
      WHERE pm.project_id = ?
      LIMIT 1
    `, [projectId]);

    const projectRow = projectRows[0];

    if (!projectRow) {
      res.status(404).json({ message: 'Project not found' });
      return;
    }

    const project = mapProjectRow(projectRow);

    const [inventoryRows] = await pool.query(`
      SELECT
        i.ProductID AS id,
        i.Category AS category,
        i.Name AS name,
        i.Make AS make,
        i.Model AS model,
        i.\`Condition\` AS \`condition\`,
        i.Owner AS owner,
        DATE_FORMAT(i.Handover_Date, '%Y-%m-%d') AS handoverDate,
        i.addItem_remarks AS remarks
      FROM ${TABLES.inventory} i
      WHERE i.project_id = ?
      ORDER BY i.Name ASC
    `, [projectId]);

    const inventory = inventoryRows.map(mapInventoryRow);

    const [transactionRows] = await pool.query(`
      SELECT
        td.Transaction_uid AS id,
        proj.project_id AS projectId,
        td.EwayBillNo AS ewayBill,
        td.Source AS source,
        td.Destination AS destination,
        td.sender_uid AS sender,
        td.receiver_uid AS receiver,
        ${transactionSenderSelect},
        ${transactionReceiverSelect},
        ${transactionSourceSelect},
        ${transactionDestinationSelect},
        td.Status AS status,
        DATE_FORMAT(td.InitiationDate, '%Y-%m-%d') AS date,
        DATE_FORMAT(td.CompletionDate, '%Y-%m-%d') AS completedDate,
        COALESCE(items.item_count, 0) AS itemsCount
      FROM ${TABLES.transactions} td
      LEFT JOIN (
        SELECT
          tpd.Transaction_uid,
          MAX(inv.project_id) AS project_id
        FROM ${TABLES.transactionItems} tpd
        LEFT JOIN ${TABLES.inventory} inv ON inv.ProductID = tpd.ProductID
        GROUP BY tpd.Transaction_uid
      ) AS proj ON proj.Transaction_uid = td.Transaction_uid
      LEFT JOIN (
        SELECT Transaction_uid, COUNT(*) AS item_count
          FROM ${TABLES.transactionItems}
         GROUP BY Transaction_uid
      ) AS items ON items.Transaction_uid = td.Transaction_uid
      ${transactionSenderJoin}
      ${transactionReceiverJoin}
      ${transactionSourceJoin}
      ${transactionDestinationJoin}
      WHERE proj.project_id = ?
      ORDER BY td.InitiationDate DESC, td.Transaction_uid DESC
    `, [projectId]);

    const transactionIds = transactionRows.map((row) => row.id);
    let itemsByTransaction = {};

    if (transactionIds.length > 0) {
      const placeholders = transactionIds.map(() => '?').join(', ');
      const [transactionItemsRows] = await pool.query(`
        SELECT
          tpd.Transaction_uid AS transactionId,
          tpd.ProductDetails_uid AS itemUid,
          tpd.ProductID AS itemId,
          inv.Category AS category,
          inv.Name AS name,
          inv.Make AS make,
          inv.Model AS model,
          COALESCE(tpd.ReceiverCondition, tpd.SenderCondition, inv.\`Condition\`) AS \`condition\`,
          COALESCE(tpd.ReceiverRemark, tpd.SenderRemark, '') AS remarks
        FROM ${TABLES.transactionItems} tpd
        LEFT JOIN ${TABLES.inventory} inv ON inv.ProductID = tpd.ProductID
        WHERE tpd.Transaction_uid IN (${placeholders})
        ORDER BY tpd.Transaction_uid, tpd.ProductDetails_uid
      `, transactionIds);

      itemsByTransaction = transactionItemsRows.reduce((acc, row) => {
        const transactionIdKey = row.transactionId;
        if (!acc[transactionIdKey]) {
          acc[transactionIdKey] = [];
        }
        acc[transactionIdKey].push(mapTransactionItemRow(row));
        return acc;
      }, {});
    }

    const transactions = transactionRows.map((row) => {
      const mapped = mapTransactionRow(row);
      mapped.items = itemsByTransaction[row.id] || [];
      mapped.itemsCount = mapped.items.length;
      return mapped;
    });

    let employees = [];
    if (hasEmployees) {
      const [employeeRows] = await pool.query(`
        SELECT
          u.userinfo_uid AS id,
          u.Name AS name,
          u.ID AS employeeId,
          u.TypeOfAccount AS typeOfAccount,
          u.MailID AS email,
          u.PhoneNo AS phone,
          COUNT(DISTINCT inv.ProductID) AS inventoryCount
        FROM ${TABLES.employees} u
        LEFT JOIN ${TABLES.inventory} inv ON inv.project_id = u.project_id 
          AND (inv.Owner = u.userinfo_uid OR inv.Owner = u.ID OR inv.Owner = u.Name)
        WHERE u.project_id = ?
        GROUP BY u.userinfo_uid, u.Name, u.ID, u.TypeOfAccount, u.MailID, u.PhoneNo
        ORDER BY u.Name ASC
      `, [projectId]);

      employees = employeeRows.map(mapEmployeeRow);
    }

    res.json({
      project,
      inventory,
      transactions,
      employees,
    });
  } catch (error) {
    next(error);
  }
});

export default router;

