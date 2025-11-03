function normalizeStatusValue(value) {
  if (value === undefined || value === null) {
    return { code: null, label: null, raw: value };
  }

  const stringValue = String(value).trim();
  if (stringValue.length === 0) {
    return { code: null, label: null, raw: value };
  }

  const lower = stringValue.toLowerCase();
  let code = null;
  let label = null;

  if (!Number.isNaN(Number(stringValue))) {
    const numericValue = Number(stringValue);
    code = numericValue;
    if (numericValue === 1) {
      label = 'Approved';
    } else if (numericValue === 2) {
      label = 'Rejected';
    } else {
      label = stringValue;
    }
  } else if (lower === 'approved') {
    label = 'Approved';
    code = 1;
  } else if (lower === 'disapproved' || lower === 'rejected') {
    label = 'Rejected';
    code = 2;
  } else {
    label = stringValue.charAt(0).toUpperCase() + stringValue.slice(1);
  }

  return {
    code,
    label,
    raw: value,
  };
}

function normalizeConditionValue(value) {
  if (value === undefined || value === null) {
    return { code: null, label: 'Unknown', raw: value };
  }

  const stringValue = String(value).trim();
  if (stringValue.length === 0) {
    return { code: null, label: 'Unknown', raw: value };
  }

  const numericValue = Number(stringValue);
  if (!Number.isNaN(numericValue)) {
    switch (numericValue) {
      case 0:
        return { code: 0, label: 'Good', raw: value };
      case 1:
        return { code: 1, label: 'Needs Attention', raw: value };
      case 2:
        return { code: 2, label: 'Damaged', raw: value };
      default:
        return { code: numericValue, label: stringValue, raw: value };
    }
  }

  const lower = stringValue.toLowerCase();
  if (lower === 'good') {
    return { code: 0, label: 'Good', raw: value };
  }
  if (lower === 'needs attention' || lower === 'not ok' || lower === 'not_ok') {
    return { code: 1, label: 'Needs Attention', raw: value };
  }
  if (lower === 'damaged') {
    return { code: 2, label: 'Damaged', raw: value };
  }

  return {
    code: null,
    label: stringValue.charAt(0).toUpperCase() + stringValue.slice(1),
    raw: value,
  };
}

export function mapProjectRow(row) {
  const latValue = row.lat ?? row.latitude;
  const lngValue = row.lng ?? row.longitude;

  return {
    id: row.projectId ?? row.id ?? row.categoryId ?? null,
    projectId: row.projectId ?? row.id ?? row.categoryId ?? null,
    categoryId: row.categoryId ?? null,
    name:
      row.locationName ||
      row.projectName ||
      row.name ||
      (row.projectId ? `Project ${row.projectId}` : null),
    city: row.city ?? null,
    state: row.state ?? null,
    lat: latValue !== undefined && latValue !== null ? Number(latValue) : null,
    lng: lngValue !== undefined && lngValue !== null ? Number(lngValue) : null,
    inventoryCount:
      row.inventoryCount !== undefined && row.inventoryCount !== null
        ? Number(row.inventoryCount)
        : 0,
    transactionsCount:
      row.transactionsCount !== undefined && row.transactionsCount !== null
        ? Number(row.transactionsCount)
        : 0,
    employeesCount:
      row.employeesCount !== undefined && row.employeesCount !== null
        ? Number(row.employeesCount)
        : 0,
  };
}

export function mapInventoryRow(row) {
  const conditionInfo = normalizeConditionValue(row.condition ?? row.Condition);

  return {
    id: row.itemId || row.id,
    category: row.category,
    name: row.name,
    make: row.make,
    model: row.model,
    condition: conditionInfo.label,
    conditionCode: conditionInfo.code,
    owner: row.owner,
    handoverDate: row.handoverDate,
    remarks: row.remarks || '',
  };
}

export function mapTransactionItemRow(row) {
  const conditionInfo = normalizeConditionValue(row.condition ?? row.Condition);

  return {
    id: row.itemId || row.itemUid || row.id,
    category: row.category,
    name: row.name,
    make: row.make,
    model: row.model,
    condition: conditionInfo.label,
    conditionCode: conditionInfo.code,
    remarks: row.remarks || '',
  };
}

export function mapTransactionRow(row) {
  const statusInfo = normalizeStatusValue(row.status);

  return {
    id: row.id,
    projectId: row.projectId,
    formNo: row.formNo || row.id,
    ewayBill: row.ewayBill,
    source: row.source,
    sourceName: row.sourceName || row.source_name || row.source || null,
    destination: row.destination,
    destinationName: row.destinationName || row.destination_name || row.destination || null,
    sender: row.sender,
    senderName: row.senderName || row.sender_name || null,
    receiver: row.receiver,
    receiverName: row.receiverName || row.receiver_name || null,
    date: row.date,
    completedDate: row.completedDate,
    status: statusInfo.label ?? row.status ?? null,
    statusCode: statusInfo.code,
    rawStatus: statusInfo.raw,
    itemsCount:
      row.itemsCount !== undefined && row.itemsCount !== null
        ? Number(row.itemsCount)
        : 0,
  };
}

export function mapEmployeeRow(row) {
  return {
    id: row.id ?? row.userinfoUid ?? row.userinfo_uid ?? null,
    name: row.name ?? row.employeeName ?? null,
    userId: row.employeeId ?? row.userId ?? row.ID ?? null,
    typeOfAccount: row.typeOfAccount ?? row.TypeOfAccount ?? null,
    email: row.email ?? row.mailId ?? row.MailID ?? null,
    phone: row.phone ?? row.PhoneNo ?? null,
    inventoryCount:
      row.inventoryCount !== undefined && row.inventoryCount !== null
        ? Number(row.inventoryCount)
        : 0,
  };
}

