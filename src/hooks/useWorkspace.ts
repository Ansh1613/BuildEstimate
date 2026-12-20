import { useCallback, useEffect, useRef, useState } from 'react';
import type { Client, Company, Project, Rate } from '../types';
import { apiJson, clearToken, getToken } from '../services/api';

export interface AuthData {
  user: { id: string; name: string; email: string };
  company?: Company | null;
}

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export function useWorkspace(auth: AuthData | null, setAuth: (auth: AuthData | null) => void) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [rates, setRates] = useState<Rate[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const projectTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const rateTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }

    apiJson<AuthData>('/me')
      .then(setAuth)
      .catch(() => clearToken())
      .finally(() => setLoading(false));
  }, [setAuth]);

  useEffect(() => {
    if (!auth) return;

    setLoading(true);
    Promise.all([
      apiJson<Project[]>('/projects'),
      apiJson<Rate[]>('/rates'),
      apiJson<Client[]>('/clients'),
      apiJson<Company | null>('/company'),
    ])
      .then(([loadedProjects, loadedRates, loadedClients, loadedCompany]) => {
        setProjects(loadedProjects);
        setRates(loadedRates);
        setClients(loadedClients);
        setCompany(loadedCompany);
        setError('');
      })
      .catch(error => setError(errorMessage(error, 'Could not load your workspace.')))
      .finally(() => setLoading(false));
  }, [auth]);

  const updateProject = useCallback((next: Project) => {
    setProjects(current => current.map(project => project.id === next.id ? next : project));
    const existingTimer = projectTimers.current[next.id];
    if (existingTimer) clearTimeout(existingTimer);

    projectTimers.current[next.id] = setTimeout(async () => {
      try {
        const saved = await apiJson<Project>(`/projects/${next.id}`, {
          method: 'PUT',
          body: JSON.stringify(next),
        });
        setProjects(current => current.map(project => project.id === saved.id ? saved : project));
      } catch (error) {
        setError(errorMessage(error, 'Failed to save project.'));
      }
    }, 450);
  }, []);

  const createProject = useCallback(async (data: unknown) => {
    try {
      const project = await apiJson<Project>('/projects', { method: 'POST', body: JSON.stringify(data) });
      setProjects(current => [project, ...current]);
      return project;
    } catch (error) {
      setError(errorMessage(error, 'Failed to create project.'));
      return null;
    }
  }, []);

  const addRate = useCallback(async () => {
    try {
      const rate = await apiJson<Rate>('/rates', { method: 'POST', body: JSON.stringify({}) });
      setRates(current => [rate, ...current]);
    } catch (error) {
      setError(errorMessage(error, 'Failed to add rate.'));
    }
  }, []);

  const updateRate = useCallback((rate: Rate) => {
    setRates(current => current.map(item => item.id === rate.id ? rate : item));
    const existingTimer = rateTimers.current[rate.id];
    if (existingTimer) clearTimeout(existingTimer);

    rateTimers.current[rate.id] = setTimeout(async () => {
      try {
        await apiJson(`/rates/${rate.id}`, { method: 'PUT', body: JSON.stringify(rate) });
      } catch (error) {
        setError(errorMessage(error, 'Failed to save rate.'));
      }
    }, 450);
  }, []);

  const deleteRate = useCallback(async (id: string) => {
    try {
      await apiJson(`/rates/${id}`, { method: 'DELETE' });
      setRates(current => current.filter(rate => rate.id !== id));
    } catch (error) {
      setError(errorMessage(error, 'Failed to delete rate.'));
    }
  }, []);

  const addClient = useCallback(async (data: unknown) => {
    try {
      const client = await apiJson<Client>('/clients', { method: 'POST', body: JSON.stringify(data) });
      setClients(current => [client, ...current]);
      return client;
    } catch (error) {
      setError(errorMessage(error, 'Failed to add client.'));
      return null;
    }
  }, []);

  const deleteClient = useCallback(async (id: string) => {
    try {
      await apiJson(`/clients/${id}`, { method: 'DELETE' });
      setClients(current => current.filter(client => client.id !== id));
    } catch (error) {
      setError(errorMessage(error, 'Failed to delete client.'));
    }
  }, []);

  const saveCompany = useCallback(async (data: Company) => {
    try {
      const saved = await apiJson<Company>('/company', { method: 'PUT', body: JSON.stringify(data) });
      setCompany(saved);
    } catch (error) {
      setError(errorMessage(error, 'Failed to save company settings.'));
    }
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setAuth(null);
    setProjects([]);
    setRates([]);
    setClients([]);
    setCompany(null);
  }, [setAuth]);

  return {
    projects, rates, clients, company, loading, error, setError,
    updateProject, createProject, addRate, updateRate, deleteRate,
    addClient, deleteClient, saveCompany, logout,
  };
}
