const fs = require('fs');
const { parse } = require('csv-parse');

/**
 * Parse a CSV file and return an array of objects
 * Expected CSV columns (case-insensitive):
 * full_name, email, phone, department, designation, date_of_joining,
 * salary_grade, bank_account_number, pan_number,
 * emergency_contact_name, emergency_contact_phone, emergency_contact_relationship
 */
const parseCsvFile = (filePath) => {
  return new Promise((resolve, reject) => {
    const records = [];
    const errors = [];
    let rowIndex = 0;

    fs.createReadStream(filePath)
      .pipe(parse({
        columns: header => header.map(h => h.toLowerCase().trim().replace(/ /g, '_')),
        skip_empty_lines: true,
        trim: true,
      }))
      .on('data', (record) => {
        rowIndex++;
        // Basic validation
        const rowErrors = [];
        if (!record.full_name) rowErrors.push('full_name is required');
        if (!record.email) rowErrors.push('email is required');
        if (!record.date_of_joining) rowErrors.push('date_of_joining is required');

        if (rowErrors.length > 0) {
          errors.push({ row: rowIndex, errors: rowErrors, data: record });
        } else {
          records.push({ ...record, _row: rowIndex });
        }
      })
      .on('error', (err) => reject(err))
      .on('end', () => resolve({ records, errors }));
  });
};

module.exports = { parseCsvFile };
