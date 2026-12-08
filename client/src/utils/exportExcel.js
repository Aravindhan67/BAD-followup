import * as XLSX from 'xlsx';

function formatExcelDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

export function exportLeadsToExcel(leads, filenamePrefix = 'bda-leads') {
  const rows = leads.map((lead, idx) => ({
    'S.No': idx + 1,
    'Client Name': lead.clientName || '',
    Contact: lead.contact || '',
    Company: lead.company || '',
    'Service Needed': lead.serviceNeeded || '',
    'Budget Tier': lead.budgetTier || '',
    'Lead Status': lead.leadStatus || '',
    'Next Follow-up Date': formatExcelDate(lead.nextFollowUpDate),
    'Meeting Time': lead.meetingTime || '',
    'BDA Name': lead.bdaName || '',
    'Quick Note': lead.quickNote || '',
    'Total Calls': lead.followUpLogs?.length || 0,
    'Created Date': formatExcelDate(lead.createdAt),
    'Last Updated': formatExcelDate(lead.updatedAt),
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 15 },
    { wch: 15 },
    { wch: 18 },
    { wch: 16 },
    { wch: 32 },
    { wch: 11 },
    { wch: 14 },
    { wch: 14 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Leads');

  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${filenamePrefix}-${today}.xlsx`);
}
