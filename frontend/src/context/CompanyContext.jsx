import React, { createContext, useContext, useState, useCallback } from 'react';

const CompanyContext = createContext(null);

export const CompanyProvider = ({ children }) => {
  const [company, setCompany] = useState(() => {
    try {
      const saved = localStorage.getItem('hr_company');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const updateCompany = useCallback((companyData) => {
    setCompany(companyData);
    if (companyData) {
      localStorage.setItem('hr_company', JSON.stringify(companyData));
    } else {
      localStorage.removeItem('hr_company');
    }
  }, []);

  const clearCompany = useCallback(() => {
    setCompany(null);
    localStorage.removeItem('hr_company');
  }, []);

  return (
    <CompanyContext.Provider value={{ company, updateCompany, clearCompany }}>
      {children}
    </CompanyContext.Provider>
  );
};

export const useCompany = () => {
  const ctx = useContext(CompanyContext);
  if (!ctx) throw new Error('useCompany must be used within CompanyProvider');
  return ctx;
};
