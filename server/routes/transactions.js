import { Router } from 'express';

import pool from '../db.js';
import { TABLES } from '../config.js';
import {
  mapTransactionRow,
  mapTransactionItemRow,
} from '../utils/mappers.js';

const router = Router();

const hasEmployees = Boolean(TABLES.employees);
const projectManagersTable = TABLES.projectManagers;

const senderSelect = hasEmployees ? 'sender_emp.Name AS senderName' : 'NULL AS senderName';
const receiverSelect = hasEmployees ? 'receiver_emp.Name AS receiverName' : 'NULL AS receiverName';
const senderJoin = hasEmployees
  ? `LEFT JOIN ${TABLES.employees} sender_emp ON (sender_emp.userinfo_uid = td.sender_uid OR sender_emp.ID = td.sender_uid)`
  : '';
const receiverJoin = hasEmployees
  ? `LEFT JOIN ${TABLES.employees} receiver_emp ON (receiver_emp.userinfo_uid = td.receiver_uid OR receiver_emp.ID = td.receiver_uid)`
  : '';
const sourceSelect = projectManagersTable
  ? `COALESCE(source_pm.Projects, td.Source) AS sourceName`
  : 'td.Source AS sourceName';
const destinationSelect = projectManagersTable
  ? `COALESCE(destination_pm.Projects, td.Destination) AS destinationName`
  : 'td.Destination AS destinationName';
const sourceJoin = projectManagersTable
  ? `LEFT JOIN ${projectManagersTable} source_pm ON source_pm.project_id = td.Source`
  : '';
const destinationJoin = projectManagersTable
  ? `LEFT JOIN ${projectManagersTable} destination_pm ON destination_pm.project_id = td.Destination`
  : '';

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        td.Transaction_uid AS id,
        proj.project_id AS projectId,
        td.EwayBillNo AS ewayBill,
        td.Source AS source,
        td.Destination AS destination,
        td.sender_uid AS sender,
        td.receiver_uid AS receiver,
        ${senderSelect},
        ${receiverSelect},
        ${sourceSelect},
        ${destinationSelect},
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
      ${senderJoin}
      ${receiverJoin}
      ${sourceJoin}
      ${destinationJoin}
      ORDER BY td.InitiationDate DESC, td.Transaction_uid DESC
    `);

    res.json(rows.map(mapTransactionRow));
  } catch (error) {
    next(error);
  }
});

router.get('/:transactionId', async (req, res, next) => {
  const { transactionId } = req.params;

  try {
    const [transactionRows] = await pool.query(`
      SELECT
        td.Transaction_uid AS id,
        proj.project_id AS projectId,
        td.EwayBillNo AS ewayBill,
        td.Source AS source,
        td.Destination AS destination,
        td.sender_uid AS sender,
        td.receiver_uid AS receiver,
        ${senderSelect},
        ${receiverSelect},
        ${sourceSelect},
        ${destinationSelect},
        td.Status AS status,
        DATE_FORMAT(td.InitiationDate, '%Y-%m-%d') AS date,
        DATE_FORMAT(td.CompletionDate, '%Y-%m-%d') AS completedDate
      FROM ${TABLES.transactions} td
      LEFT JOIN (
        SELECT
          tpd.Transaction_uid,
          MAX(inv.project_id) AS project_id
        FROM ${TABLES.transactionItems} tpd
        LEFT JOIN ${TABLES.inventory} inv ON inv.ProductID = tpd.ProductID
        GROUP BY tpd.Transaction_uid
      ) AS proj ON proj.Transaction_uid = td.Transaction_uid
      ${senderJoin}
      ${receiverJoin}
      ${sourceJoin}
      ${destinationJoin}
      WHERE td.Transaction_uid = ?
      LIMIT 1
    `, [transactionId]);

    if (transactionRows.length === 0) {
      res.status(404).json({ message: 'Transaction not found' });
      return;
    }

    const transaction = mapTransactionRow(transactionRows[0]);

    const [transactionItems] = await pool.query(`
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
      WHERE tpd.Transaction_uid = ?
      ORDER BY tpd.ProductDetails_uid ASC
    `, [transactionId]);

    transaction.items = transactionItems.map(mapTransactionItemRow);
    transaction.itemsCount = transaction.items.length;

    let projectTransactions = [];
    if (transaction.projectId != null) {
      const [projectTransactionsRows] = await pool.query(`
        SELECT
          td.Transaction_uid AS id,
          proj.project_id AS projectId,
          td.EwayBillNo AS ewayBill,
          td.Source AS source,
          td.Destination AS destination,
          td.sender_uid AS sender,
          td.receiver_uid AS receiver,
        ${senderSelect},
        ${receiverSelect},
        ${sourceSelect},
        ${destinationSelect},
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
        ${senderJoin}
        ${receiverJoin}
        ${sourceJoin}
        ${destinationJoin}
        WHERE proj.project_id = ?
        ORDER BY td.InitiationDate DESC, td.Transaction_uid DESC
      `, [transaction.projectId]);

      projectTransactions = projectTransactionsRows.map(mapTransactionRow);
    }

    res.json({
      transaction,
      projectTransactions,
    });
  } catch (error) {
    next(error);
  }
});

export default router;

