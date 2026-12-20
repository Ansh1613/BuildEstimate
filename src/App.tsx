import { useMemo, useState } from 'react';
import type { AuthData } from './hooks/useWorkspace';
import { useWorkspace } from './hooks/useWorkspace';
import Login from './components/auth/Login';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import Clients from './pages/Clients';
import Rates from './pages/Rates';
import Quotations from './pages/Quotations';
import SettingsPage from './pages/Settings';
import ProjectView from './components/project/ProjectView';
import './styles.css';

export default function App() {
  const [auth, setAuth] = useState<AuthData | null>(null);
  const [page, setPage] = useState('Dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [query, setQuery] = useState('');
  const workspace = useWorkspace(auth, setAuth);

  const selectedProject = workspace.projects.find(project => project.id === selectedProjectId) || workspace.projects[0];
  const filteredProjects = useMemo(() => workspace.projects.filter(project => `${project.name} ${project.client} ${project.location}`.toLowerCase().includes(query.toLowerCase())), [workspace.projects, query]);
  const totalValue = useMemo(() => workspace.projects.reduce((sum, project) => sum + project.boq.reduce((subtotal, item) => subtotal + item.quantity * item.rate, 0), 0), [workspace.projects]);
  const activeProjects = workspace.projects.filter(project => project.status === 'Active').length;

  const openProject = (id: string) => { setSelectedProjectId(id); setPage('Project'); };
  const createProject = async (data: unknown) => {
    const project = await workspace.createProject(data);
    if (project) { setSelectedProjectId(project.id); setPage('Project'); }
    return project;
  };

  if (workspace.loading) return <LoadingScreen />;
  if (!auth) return <Login onAuth={setAuth} />;

  const title = page === 'Project' ? (selectedProject?.name || 'Project') : page;
  const initials = String(auth.user.name || 'U').slice(0, 2).toUpperCase();

  return <div className="app">
    <Sidebar page={page} setPage={setPage} auth={auth} company={workspace.company} onLogout={workspace.logout} />
    <main className="main">
      <Header title={title} query={query} onQueryChange={setQuery} initials={initials} />
      {workspace.error && <div className="api-alert">{workspace.error}</div>}
      {page === 'Dashboard' && <Dashboard projects={workspace.projects} active={activeProjects} totalValue={totalValue} onOpen={openProject} />}
      {page === 'Projects' && <Projects projects={filteredProjects} clients={workspace.clients} onCreate={createProject} onOpen={openProject} />}
      {page === 'Project' && selectedProject && <ProjectView project={selectedProject} projects={workspace.projects} rates={workspace.rates} onUpdate={workspace.updateProject} onBack={() => setPage('Projects')} />}
      {page === 'Clients' && <Clients clients={workspace.clients} onAdd={workspace.addClient} onDelete={workspace.deleteClient} />}
      {page === 'Rates' && <Rates rates={workspace.rates} onAdd={workspace.addRate} onChange={workspace.updateRate} onDelete={workspace.deleteRate} />}
      {page === 'Quotations' && <Quotations projects={workspace.projects} />}
      {page === 'Settings' && <SettingsPage company={workspace.company} onSave={workspace.saveCompany} />}
    </main>
  </div>;
}

function LoadingScreen() {
  return <div className="app"><main className="main"><div className="loading-screen"><div className="brandmark">B</div><h2>Loading BuildEstimate</h2><p>Connecting to your workspace…</p></div></main></div>;
}
