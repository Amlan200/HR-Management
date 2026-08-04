import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import api from '../../api/axiosInstance';
import LoadingSpinner from '../ui/LoadingSpinner';

const RELATIONSHIPS = ['Spouse', 'Parent', 'Sibling', 'Child', 'Friend', 'Other'];

export default function EmployeeForm({ employee, onSuccess, onCancel }) {
  const [lookupData, setLookupData] = useState({ departments: [], salaryGrades: [] });
  const [photoPreview, setPhotoPreview] = useState(
    employee?.profile_photo ? `/uploads/photos/${employee.profile_photo}` : null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const isEdit = !!employee;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: employee
      ? {
          full_name: employee.full_name || '',
          email: employee.email || '',
          phone: employee.phone || '',
          address: employee.address || '',
          department_id: employee.department_id || '',
          designation: employee.designation || '',
          date_of_joining: employee.date_of_joining
            ? employee.date_of_joining.split('T')[0]
            : '',
          salary_grade_id: employee.salary_grade_id || '',
          bank_account_number: employee.bank_account_number || '',
          pan_number: employee.pan_number || '',
          emergency_contact_name: employee.emergency_contact_name || '',
          emergency_contact_phone: employee.emergency_contact_phone || '',
          emergency_contact_relationship: employee.emergency_contact_relationship || '',
          status: employee.status || 'active',
        }
      : {
          status: 'active',
        },
  });

  useEffect(() => {
    api
      .get('/employees/lookup-data')
      .then((res) => setLookupData(res.data.data || res.data))
      .catch(() => {});
  }, []);

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => setPhotoPreview(ev.target.result);
      reader.readAsDataURL(file);
    }
  };

  const onSubmit = async (data) => {
    setLoading(true);
    setError('');
    try {
      const formData = new FormData();
      Object.entries(data).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') formData.append(k, v);
      });
      const photoInput = document.getElementById('profile_photo_input');
      if (photoInput?.files[0]) formData.append('profile_photo', photoInput.files[0]);

      if (isEdit) {
        await api.put(`/employees/${employee.id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        await api.post('/employees', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save employee. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const initials = employee?.full_name
    ? employee.full_name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .substring(0, 2)
    : '👤';

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      {error && (
        <div className="alert alert-error" style={{ marginBottom: '20px' }}>
          ⚠️ {error}
        </div>
      )}

      {/* Employee ID display for edit mode */}
      {isEdit && employee.employee_id && (
        <div
          style={{
            background: 'rgba(59,130,246,0.08)',
            border: '1px solid rgba(59,130,246,0.2)',
            borderRadius: 'var(--radius-md)',
            padding: '10px 16px',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span style={{ color: 'var(--text-muted)', fontSize: '12px', fontWeight: 600 }}>
            EMPLOYEE ID
          </span>
          <span style={{ color: 'var(--color-primary-light)', fontWeight: 700, fontSize: '15px' }}>
            {employee.employee_id}
          </span>
        </div>
      )}

      {/* Photo Upload */}
      <div className="photo-upload-wrapper" style={{ marginBottom: '28px' }}>
        <div className="photo-preview">
          {photoPreview ? (
            <img
              src={photoPreview}
              alt="Profile preview"
              style={{
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                objectFit: 'cover',
                border: '3px solid var(--border-color)',
              }}
            />
          ) : (
            <div
              className="avatar-placeholder avatar-lg"
              style={{ fontSize: '28px', width: '100px', height: '100px', borderRadius: '50%' }}
            >
              {initials}
            </div>
          )}
          <button
            type="button"
            className="photo-edit-btn"
            onClick={() => document.getElementById('profile_photo_input').click()}
            title="Upload photo"
          >
            ✏️
          </button>
        </div>
        <input
          id="profile_photo_input"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          style={{ display: 'none' }}
          onChange={handlePhotoChange}
        />
        <span className="text-sm text-muted">Click ✏️ to upload photo (JPG, PNG, WebP • max 5MB)</span>
      </div>

      {/* Section: Personal Info */}
      <div style={{ marginBottom: '8px' }}>
        <div
          style={{
            fontSize: '11px',
            fontWeight: 700,
            color: 'var(--color-primary-light)',
            textTransform: 'uppercase',
            letterSpacing: '0.1em',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span>👤</span> Personal Information
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">
              Full Name <span className="required">*</span>
            </label>
            <input
              className={`form-control ${errors.full_name ? 'error' : ''}`}
              placeholder="e.g. John Doe"
              {...register('full_name', {
                required: 'Full name is required',
                minLength: { value: 2, message: 'Name must be at least 2 characters' },
              })}
            />
            {errors.full_name && (
              <div className="form-error">⚠ {errors.full_name.message}</div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">
              Email <span className="required">*</span>
            </label>
            <input
              type="email"
              className={`form-control ${errors.email ? 'error' : ''}`}
              placeholder="employee@company.com"
              {...register('email', {
                required: 'Email is required',
                pattern: {
                  value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                  message: 'Enter a valid email address',
                },
              })}
            />
            {errors.email && (
              <div className="form-error">⚠ {errors.email.message}</div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">Phone Number</label>
            <input
              className={`form-control ${errors.phone ? 'error' : ''}`}
              placeholder="+1 (555) 000-0000"
              {...register('phone', {
                pattern: {
                  value: /^[\d\s\+\-\(\)]{7,20}$/,
                  message: 'Enter a valid phone number',
                },
              })}
            />
            {errors.phone && (
              <div className="form-error">⚠ {errors.phone.message}</div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">Status</label>
            <select className="form-control" {...register('status')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="terminated">Terminated</option>
            </select>
          </div>

          <div className="form-group form-full">
            <label className="form-label">Address</label>
            <textarea
              className="form-control"
              rows={2}
              placeholder="Street, City, State, ZIP"
              style={{ resize: 'vertical' }}
              {...register('address')}
            />
          </div>
        </div>
      </div>

      {/* Section: Employment Info */}
      <div style={{ margin: '8px 0' }}>
        <div
          style={{
            fontSize: '11px',
            fontWeight: 700,
            color: 'var(--color-accent)',
            textTransform: 'uppercase',
            letterSpacing: '0.1em',
            marginBottom: '16px',
            marginTop: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span>💼</span> Employment Details
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">
              Department <span className="required">*</span>
            </label>
            <select
              className={`form-control ${errors.department_id ? 'error' : ''}`}
              {...register('department_id', { required: 'Department is required' })}
            >
              <option value="">— Select Department —</option>
              {lookupData.departments?.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            {errors.department_id && (
              <div className="form-error">⚠ {errors.department_id.message}</div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">
              Designation <span className="required">*</span>
            </label>
            <input
              className={`form-control ${errors.designation ? 'error' : ''}`}
              placeholder="e.g. Software Engineer"
              {...register('designation', { required: 'Designation is required' })}
            />
            {errors.designation && (
              <div className="form-error">⚠ {errors.designation.message}</div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">
              Date of Joining <span className="required">*</span>
            </label>
            <input
              type="date"
              className={`form-control ${errors.date_of_joining ? 'error' : ''}`}
              {...register('date_of_joining', { required: 'Date of joining is required' })}
            />
            {errors.date_of_joining && (
              <div className="form-error">⚠ {errors.date_of_joining.message}</div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">Salary Grade</label>
            <select className="form-control" {...register('salary_grade_id')}>
              <option value="">— Select Salary Grade —</option>
              {lookupData.salaryGrades?.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.grade_name} ({g.min_salary?.toLocaleString()} – {g.max_salary?.toLocaleString()})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Section: Financial Info */}
      <div style={{ margin: '8px 0' }}>
        <div
          style={{
            fontSize: '11px',
            fontWeight: 700,
            color: 'var(--color-warning)',
            textTransform: 'uppercase',
            letterSpacing: '0.1em',
            marginBottom: '16px',
            marginTop: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span>🏦</span> Financial & Tax
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">Bank Account Number</label>
            <input
              className="form-control"
              placeholder="e.g. 1234567890"
              {...register('bank_account_number')}
            />
          </div>

          <div className="form-group">
            <label className="form-label">PAN Number</label>
            <input
              className={`form-control ${errors.pan_number ? 'error' : ''}`}
              placeholder="e.g. ABCDE1234F"
              style={{ textTransform: 'uppercase' }}
              {...register('pan_number', {
                pattern: {
                  value: /^[A-Z]{5}[0-9]{4}[A-Z]$/,
                  message: 'Invalid PAN format (e.g. ABCDE1234F)',
                },
              })}
            />
            {errors.pan_number && (
              <div className="form-error">⚠ {errors.pan_number.message}</div>
            )}
          </div>
        </div>
      </div>

      {/* Section: Emergency Contact */}
      <div style={{ margin: '8px 0' }}>
        <div
          style={{
            fontSize: '11px',
            fontWeight: 700,
            color: 'var(--color-danger)',
            textTransform: 'uppercase',
            letterSpacing: '0.1em',
            marginBottom: '16px',
            marginTop: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span>🆘</span> Emergency Contact
        </div>

        <div className="form-grid-3">
          <div className="form-group">
            <label className="form-label">Contact Name</label>
            <input
              className="form-control"
              placeholder="Full name"
              {...register('emergency_contact_name')}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Contact Phone</label>
            <input
              className="form-control"
              placeholder="+1 (555) 000-0000"
              {...register('emergency_contact_phone')}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Relationship</label>
            <select className="form-control" {...register('emergency_contact_relationship')}>
              <option value="">— Select —</option>
              {RELATIONSHIPS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Form Actions */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '12px',
          marginTop: '24px',
          paddingTop: '20px',
          borderTop: '1px solid var(--border-color)',
        }}
      >
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={loading}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? (
            <>
              <LoadingSpinner size="sm" />
              {isEdit ? 'Saving...' : 'Creating...'}
            </>
          ) : isEdit ? (
            '💾 Save Changes'
          ) : (
            '✅ Create Employee'
          )}
        </button>
      </div>
    </form>
  );
}
