import { useEffect, useMemo, useState } from 'react';
import {
  Bell, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp,
  Clock3, Cloud, FileImage, Filter, Grid3X3, ImagePlus, LayoutDashboard, LockKeyhole,
  LogOut, Mail, Pencil, Plus, Search, Settings2, Sparkles,
  Trash2, UsersRound, X
} from 'lucide-react';
import { api, setApiAccessToken } from './api.js';
import { isSupabaseConfigured, supabase } from './supabase.js';

const STATUSES = [
  { id: 'brainstorm', label: 'Brainstorm', short: 'Ideia', color: '#a777e8' },
  { id: 'esboco', label: 'Esboço', short: 'Esboço', color: '#e5a44c' },
  { id: 'lineart', label: 'Lineart', short: 'Lineart', color: '#4d8ee7' },
  { id: 'finalizacao', label: 'Finalização', short: 'Final', color: '#2ca986' },
  { id: 'revisao', label: 'Em revisão', short: 'Revisão', color: '#ef765b' },
  { id: 'aprovado', label: 'Aprovado', short: 'Aprovado', color: '#3aaa6d' }
];
const DAYS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const monthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
const todayKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};
const formatDate = (value) => new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value}T12:00:00`));
const getStatus = (id) => STATUSES.find((status) => status.id === id) || STATUSES[0];

function buildCalendar(date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const previousDays = new Date(year, month, 0).getDate();
  return Array.from({ length: 42 }, (_, index) => {
    const rawDay = index - firstDay + 1;
    let cellDate;
    if (rawDay < 1) cellDate = new Date(year, month - 1, previousDays + rawDay);
    else if (rawDay > daysInMonth) cellDate = new Date(year, month + 1, rawDay - daysInMonth);
    else cellDate = new Date(year, month, rawDay);
    const iso = `${cellDate.getFullYear()}-${String(cellDate.getMonth() + 1).padStart(2, '0')}-${String(cellDate.getDate()).padStart(2, '0')}`;
    return { date: cellDate, iso, currentMonth: cellDate.getMonth() === month };
  });
}

function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  setApiAccessToken(session?.access_token);

  if (!authReady) return <div className="auth-loading"><span>Carregando...</span></div>;
  if (isSupabaseConfigured && !session) return <AuthScreen />;

  return <CalendarApp cloudMode={isSupabaseConfigured} onSignOut={() => supabase?.auth.signOut()} />;
}

function AuthScreen() {
  const [mode, setMode] = useState('login');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const result = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email: form.email, password: form.password })
      : await supabase.auth.signUp({ email: form.email, password: form.password, options: { data: { name: form.name } } });
    setLoading(false);
    if (result.error) return setError(result.error.message);
    if (mode === 'signup' && !result.data.session) setMessage('Conta criada. Confira seu e-mail para confirmar o acesso.');
  }

  return <main className="auth-page">
    <form className="auth-card" onSubmit={submit}>
      <header className="auth-heading">
        <h1>{mode === 'login' ? 'Entrar' : 'Criar conta'}</h1>
        <p>{mode === 'login' ? 'Acesse seu calendário de postagens.' : 'Preencha seus dados para começar.'}</p>
      </header>
      {mode === 'signup' && <label className="auth-field"><span>Nome</span><div><UsersRound size={17} /><input name="name" placeholder="Seu nome" required /></div></label>}
      <label className="auth-field"><span>E-mail</span><div><Mail size={17} /><input type="email" name="email" placeholder="voce@email.com" required /></div></label>
      <label className="auth-field"><span>Senha</span><div><LockKeyhole size={17} /><input type="password" name="password" minLength="6" placeholder="Mínimo de 6 caracteres" required /></div></label>
      {error && <div className="auth-alert error">{error}</div>}
      {message && <div className="auth-alert success">{message}</div>}
      <button className="primary-button auth-submit" disabled={loading}>{loading ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar conta'}</button>
      <button type="button" className="auth-switch" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); setMessage(''); }}>{mode === 'login' ? 'Criar uma conta' : 'Voltar para o login'}</button>
    </form>
  </main>;
}

function CalendarApp({ cloudMode, onSignOut }) {
  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [clients, setClients] = useState([]);
  const [posts, setPosts] = useState([]);
  const [clientFilter, setClientFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [view, setView] = useState('month');
  const [selectedPost, setSelectedPost] = useState(null);
  const [editingPost, setEditingPost] = useState(null);
  const [newPostDate, setNewPostDate] = useState(null);
  const [newClientOpen, setNewClientOpen] = useState(false);
  const [dropTarget, setDropTarget] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const key = monthKey(currentMonth);
  const calendar = useMemo(() => buildCalendar(currentMonth), [currentMonth]);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [clientData, postData] = await Promise.all([api.getClients(), api.getPosts(key)]);
      setClients(clientData);
      setPosts(postData);
    } catch (loadError) { setError(loadError.message); }
    finally { setLoading(false); }
  }

  useEffect(() => { loadData(); }, [key]);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  const visiblePosts = posts.filter((post) => {
    const matchesClient = clientFilter === 'all' || post.clientId === clientFilter;
    const matchesStatus = statusFilter === 'all' || post.status === statusFilter;
    const matchesQuery = post.title.toLowerCase().includes(query.toLowerCase());
    return matchesClient && matchesStatus && matchesQuery;
  });
  const getClient = (id) => clients.find((client) => client.id === id);
  const monthTotal = posts.length;

  function replacePost(updated) {
    setPosts((current) => current.map((post) => post.id === updated.id ? updated : post));
    setSelectedPost((current) => current?.id === updated.id ? updated : current);
  }

  function moveMonth(direction) {
    setCurrentMonth((value) => new Date(value.getFullYear(), value.getMonth() + direction, 1));
    setSelectedPost(null);
  }

  async function handleCreate(form) {
    try {
      const created = await api.createPost(form);
      if (created.scheduledDate.startsWith(key)) setPosts((current) => [...current, created]);
      setNewPostDate(null);
      setToast('Material adicionado ao calendário');
    } catch (createError) { setError(createError.message); }
  }

  async function handleCreateClient(form) {
    try {
      const created = await api.createClient(form);
      setClients((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name)));
      setNewClientOpen(false);
      setToast('Cliente adicionado');
    } catch (createError) { setError(createError.message); }
  }

  async function updateById(postId, changes, successMessage = 'Alterações salvas') {
    try {
      const updated = await api.updatePost(postId, changes);
      if (!updated.scheduledDate.startsWith(key)) {
        setPosts((current) => current.filter((post) => post.id !== postId));
        setSelectedPost(null);
      } else replacePost(updated);
      setToast(successMessage);
      return updated;
    } catch (updateError) { setError(updateError.message); return null; }
  }

  async function handleUpdate(changes) {
    if (selectedPost) await updateById(selectedPost.id, changes);
  }

  async function handleEdit(form) {
    const updated = await updateById(editingPost.id, form, 'Material atualizado');
    if (updated) setEditingPost(null);
  }

  async function handleDelete() {
    if (!selectedPost || !window.confirm(`Excluir “${selectedPost.title}” e todas as versões?`)) return;
    try {
      await api.deletePost(selectedPost.id);
      setPosts((current) => current.filter((post) => post.id !== selectedPost.id));
      setSelectedPost(null);
      setToast('Material excluído');
    } catch (deleteError) { setError(deleteError.message); }
  }

  async function handleUpload(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      const updated = await api.addVersion(selectedPost.id, formData);
      replacePost(updated);
      form.reset();
      setToast('Nova versão enviada com segurança');
    } catch (uploadError) { setError(uploadError.message); }
  }

  function startDragging(event, post) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('application/studio-post', post.id);
  }

  async function dropOnDate(event, date) {
    event.preventDefault();
    const postId = event.dataTransfer.getData('application/studio-post');
    setDropTarget('');
    const post = posts.find((item) => item.id === postId);
    if (post && post.scheduledDate !== date) await updateById(postId, { scheduledDate: date }, `Reagendado para ${formatDate(date)}`);
  }

  async function dropOnStatus(event, status) {
    event.preventDefault();
    const postId = event.dataTransfer.getData('application/studio-post');
    setDropTarget('');
    const post = posts.find((item) => item.id === postId);
    if (post && post.status !== status) await updateById(postId, { status }, `Movido para ${getStatus(status).label}`);
  }

  return <div className="app-shell">
    <Sidebar clients={clients} active={clientFilter} onChange={setClientFilter} total={monthTotal} onAddClient={() => setNewClientOpen(true)} onSignOut={cloudMode ? onSignOut : null} />
    <main className="workspace">
      <Header query={query} setQuery={setQuery} onCreate={() => clients.length ? setNewPostDate(`${key}-01`) : setNewClientOpen(true)} cloudMode={cloudMode} />
      <section className="content">
        <div className="page-heading">
          <div><span className="eyebrow"><Sparkles size={14} /> PLANEJAMENTO CRIATIVO</span><h1>Calendário de conteúdo</h1><p>Organize entregas, versões e aprovações em um só lugar.</p></div>
          <div className="view-switch" aria-label="Visualização">
            <button className={view === 'month' ? 'active' : ''} onClick={() => setView('month')}><Grid3X3 size={17} /> Mês</button>
            <button className={view === 'kanban' ? 'active' : ''} onClick={() => setView('kanban')}><LayoutDashboard size={17} /> Kanban</button>
          </div>
        </div>

        {!clients.length && !loading ? <EmptyWorkspace onAddClient={() => setNewClientOpen(true)} /> : <>
          <div className="calendar-panel">
            <div className="calendar-toolbar">
              <div className="month-control"><button className="icon-button" onClick={() => moveMonth(-1)} aria-label="Mês anterior"><ChevronLeft size={20} /></button><button className="month-label">{MONTHS[currentMonth.getMonth()]} <strong>{currentMonth.getFullYear()}</strong><ChevronDown size={16} /></button><button className="icon-button" onClick={() => moveMonth(1)} aria-label="Próximo mês"><ChevronRight size={20} /></button><button className="today-button" onClick={() => setCurrentMonth(new Date())}>Hoje</button></div>
              <div className="toolbar-actions"><label className="select-wrap"><Filter size={16} /><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">Todos os status</option>{STATUSES.map((status) => <option key={status.id} value={status.id}>{status.label}</option>)}</select></label><button className="secondary-button"><Settings2 size={16} /> Personalizar</button></div>
            </div>
            {error && <div className="error-banner"><CircleHelp size={18} /><span>{error}</span><button onClick={() => setError('')}><X size={16} /></button></div>}
            {view === 'month' ? <>
              <div className="weekdays">{DAYS.map((day) => <div key={day}>{day}</div>)}</div>
              <div className={`calendar-grid ${loading ? 'is-loading' : ''}`}>
                {calendar.map((day) => {
                  const dayPosts = visiblePosts.filter((post) => post.scheduledDate === day.iso);
                  return <div className={`day-cell ${day.currentMonth ? '' : 'outside'} ${dropTarget === day.iso ? 'drop-target' : ''}`} key={day.iso} onDoubleClick={() => setNewPostDate(day.iso)} onDragOver={(event) => { event.preventDefault(); setDropTarget(day.iso); }} onDragLeave={() => setDropTarget('')} onDrop={(event) => dropOnDate(event, day.iso)}>
                    <div className="day-number"><span className={day.iso === todayKey() ? 'today' : ''}>{day.date.getDate()}</span><button onClick={() => setNewPostDate(day.iso)} aria-label="Adicionar material"><Plus size={14} /></button></div>
                    <div className="day-posts">{dayPosts.slice(0, 3).map((post) => <PostCard key={post.id} post={post} client={getClient(post.clientId)} onClick={() => setSelectedPost(post)} onDragStart={startDragging} />)}{dayPosts.length > 3 && <button className="more-posts">+ {dayPosts.length - 3} materiais</button>}</div>
                  </div>;
                })}
              </div>
            </> : <KanbanBoard posts={visiblePosts} getClient={getClient} onOpen={setSelectedPost} onDragStart={startDragging} onDrop={dropOnStatus} dropTarget={dropTarget} setDropTarget={setDropTarget} />}
          </div>
          <div className="legend"><span>Status:</span>{STATUSES.map((status) => <span key={status.id}><i style={{ background: status.color }} />{status.label}</span>)}<span className="hint">Arraste para reagendar ou mudar o status</span></div>
        </>}
      </section>
    </main>

    {newPostDate && <PostFormModal mode="create" date={newPostDate} clients={clients} onClose={() => setNewPostDate(null)} onSave={handleCreate} />}
    {editingPost && <PostFormModal mode="edit" post={editingPost} clients={clients} onClose={() => setEditingPost(null)} onSave={handleEdit} />}
    {newClientOpen && <NewClientModal onClose={() => setNewClientOpen(false)} onCreate={handleCreateClient} />}
    {selectedPost && <PostDrawer post={selectedPost} client={getClient(selectedPost.clientId)} onClose={() => setSelectedPost(null)} onUpdate={handleUpdate} onUpload={handleUpload} onEdit={() => { setEditingPost(selectedPost); setSelectedPost(null); }} onDelete={handleDelete} />}
    {toast && <div className="toast"><Check size={18} />{toast}</div>}
  </div>;
}

function EmptyWorkspace({ onAddClient }) {
  return <div className="empty-workspace"><div className="empty-illustration"><UsersRound size={34} /><i /><i /></div><span className="eyebrow">PRIMEIRO PASSO</span><h2>Adicione seu primeiro cliente</h2><p>Os materiais do calendário sempre pertencem a um cliente. Depois disso, você já poderá planejar a primeira publicação.</p><button className="primary-button" onClick={onAddClient}><Plus size={17} /> Adicionar cliente</button></div>;
}

function Sidebar({ clients, active, onChange, total, onAddClient, onSignOut }) {
  return <aside className="sidebar">
    <nav className="main-nav"><button className="active"><CalendarDays size={19} /> Calendário</button><button><FileImage size={19} /> Biblioteca</button><button><UsersRound size={19} /> Clientes</button></nav>
    <div className="sidebar-section"><div className="section-title"><span>Clientes</span><button onClick={onAddClient} aria-label="Adicionar cliente"><Plus size={16} /></button></div><button className={`client-row ${active === 'all' ? 'active' : ''}`} onClick={() => onChange('all')}><i className="client-dot all-clients" /><span>Todos os clientes</span><b>{total}</b></button>{clients.map((client) => <button className={`client-row ${active === client.id ? 'active' : ''}`} onClick={() => onChange(client.id)} key={client.id}><i className="client-dot" style={{ background: client.color }} /><span>{client.name}</span></button>)}</div>
    {onSignOut && <button className="sidebar-signout" onClick={onSignOut}><LogOut size={18} /> Sair</button>}
  </aside>;
}

function Header({ query, setQuery, onCreate, cloudMode }) {
  return <header className="topbar"><label className="search"><Search size={18} /><input placeholder="Buscar material..." value={query} onChange={(event) => setQuery(event.target.value)} /><kbd>⌘ K</kbd></label><div className="top-actions">{cloudMode && <span className="cloud-badge"><Cloud size={14} /> Sincronizado</span>}<button className="icon-button"><Bell size={19} /><i /></button><button className="primary-button" onClick={onCreate}><Plus size={18} /> Novo material</button></div></header>;
}

function PostCard({ post, client, onClick, onDragStart }) {
  const status = getStatus(post.status);
  const preview = post.versions.at(-1)?.previewUrl;
  return <button className="post-card" onClick={onClick} draggable onDragStart={(event) => onDragStart(event, post)} style={{ '--client': client?.color || '#777' }}><div className="post-thumb">{preview ? <img src={preview} alt="" /> : <div className="empty-thumb"><ImagePlus size={18} /></div>}<span className="status-dot" style={{ background: status.color }} /></div><div className="post-info"><strong>{post.title}</strong><span><i style={{ background: client?.color }}>{client?.initials}</i>{post.scheduledTime} · {post.format}</span></div></button>;
}

function KanbanBoard({ posts, getClient, onOpen, onDragStart, onDrop, dropTarget, setDropTarget }) {
  return <div className="kanban-board">{STATUSES.map((status) => {
    const columnPosts = posts.filter((post) => post.status === status.id);
    return <section className={`kanban-column ${dropTarget === status.id ? 'drop-target' : ''}`} key={status.id} onDragOver={(event) => { event.preventDefault(); setDropTarget(status.id); }} onDragLeave={() => setDropTarget('')} onDrop={(event) => onDrop(event, status.id)}><header><i style={{ background: status.color }} /><strong>{status.label}</strong><span>{columnPosts.length}</span></header><div>{columnPosts.map((post) => { const client = getClient(post.clientId); const preview = post.versions.at(-1)?.previewUrl; return <button className="kanban-card" key={post.id} onClick={() => onOpen(post)} draggable onDragStart={(event) => onDragStart(event, post)}>{preview && <img src={preview} alt="" />}<strong>{post.title}</strong><span><i style={{ background: client?.color }}>{client?.initials}</i>{client?.name}</span><small><CalendarDays size={13} />{formatDate(post.scheduledDate)} · {post.scheduledTime}</small></button>; })}{!columnPosts.length && <div className="kanban-empty">Arraste um material para cá</div>}</div></section>;
  })}</div>;
}

function PostFormModal({ mode, date, post, clients, onClose, onSave }) {
  const [saving, setSaving] = useState(false);
  async function submit(event) { event.preventDefault(); setSaving(true); await onSave(Object.fromEntries(new FormData(event.currentTarget))); setSaving(false); }
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><div className="modal-card"><div className="modal-heading"><div><span className="eyebrow">{mode === 'edit' ? 'EDITAR MATERIAL' : 'NOVO MATERIAL'}</span><h2>{mode === 'edit' ? 'Atualizar publicação' : 'Planejar publicação'}</h2></div><button className="icon-button" onClick={onClose}><X size={20} /></button></div><form onSubmit={submit} className="form-grid">
    <label className="field full"><span>Título do material</span><input name="title" placeholder="Ex.: Campanha de lançamento" defaultValue={post?.title} autoFocus required /></label>
    <label className="field"><span>Cliente</span><select name="clientId" required defaultValue={post?.clientId || ''}><option value="" disabled>Selecione</option>{clients.map((client) => <option value={client.id} key={client.id}>{client.name}</option>)}</select></label>
    <label className="field"><span>Status</span><select name="status" defaultValue={post?.status || 'brainstorm'}>{STATUSES.map((status) => <option value={status.id} key={status.id}>{status.label}</option>)}</select></label>
    <label className="field"><span>Data</span><input type="date" name="scheduledDate" defaultValue={post?.scheduledDate || date} required /></label><label className="field"><span>Horário</span><input type="time" name="scheduledTime" defaultValue={post?.scheduledTime || '12:00'} /></label>
    <label className="field"><span>Canal</span><select name="channel" defaultValue={post?.channel || 'Instagram'}><option>Instagram</option><option>LinkedIn</option><option>TikTok</option><option>Facebook</option><option>Pinterest</option></select></label><label className="field"><span>Formato</span><select name="format" defaultValue={post?.format || 'Imagem'}><option>Imagem</option><option>Carrossel</option><option>Stories</option><option>Reels</option><option>Vídeo</option></select></label>
    <label className="field full"><span>Legenda ou observações</span><textarea name="caption" defaultValue={post?.caption} placeholder="Contexto, CTA, referências..." rows="3" /></label><div className="modal-actions full"><button type="button" className="secondary-button" onClick={onClose}>Cancelar</button><button className="primary-button" disabled={saving}>{saving ? 'Salvando...' : mode === 'edit' ? 'Salvar alterações' : 'Adicionar ao calendário'}</button></div>
  </form></div></div>;
}

function NewClientModal({ onClose, onCreate }) {
  const [saving, setSaving] = useState(false);
  async function submit(event) { event.preventDefault(); setSaving(true); await onCreate(Object.fromEntries(new FormData(event.currentTarget))); setSaving(false); }
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><div className="modal-card compact"><div className="modal-heading"><div><span className="eyebrow">NOVO CLIENTE</span><h2>Quem entra na agenda?</h2></div><button className="icon-button" onClick={onClose}><X size={20} /></button></div><form onSubmit={submit} className="form-grid"><label className="field full"><span>Nome do cliente</span><input name="name" placeholder="Ex.: Lume Café" autoFocus required /></label><label className="field full color-field"><span>Cor de identificação</span><input type="color" name="color" defaultValue="#7568e8" /></label><div className="modal-actions full"><button type="button" className="secondary-button" onClick={onClose}>Cancelar</button><button className="primary-button" disabled={saving}>{saving ? 'Salvando...' : 'Adicionar cliente'}</button></div></form></div></div>;
}

function PostDrawer({ post, client, onClose, onUpdate, onUpload, onEdit, onDelete }) {
  const preview = post.versions.at(-1)?.previewUrl;
  const currentIndex = STATUSES.findIndex((status) => status.id === post.status);
  return <div className="drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><aside className="drawer"><div className="drawer-top"><button className="icon-button" onClick={onClose}><X size={20} /></button><span>Detalhes do material</span><div className="drawer-tools"><button className="icon-button" onClick={onEdit} title="Editar"><Pencil size={17} /></button><button className="icon-button danger" onClick={onDelete} title="Excluir"><Trash2 size={17} /></button></div></div><div className="drawer-body">
    <div className="drawer-client"><i style={{ background: client?.color }}>{client?.initials}</i><div><span>CLIENTE</span><strong>{client?.name}</strong></div></div><h2>{post.title}</h2><div className="meta-row"><span><CalendarDays size={15} />{formatDate(post.scheduledDate)}</span><span><Clock3 size={15} />{post.scheduledTime}</span><span>{post.channel}</span></div>
    <div className="preview-stage">{preview ? <img src={preview} alt={`Preview de ${post.title}`} /> : <div><ImagePlus size={38} /><span>Nenhuma versão enviada</span></div>}<span>v{post.versions.length || 0}</span></div>
    <section className="drawer-section"><div className="drawer-section-title"><h3>Fluxo de produção</h3><span>{getStatus(post.status).label}</span></div><div className="status-track">{STATUSES.map((status, index) => <button key={status.id} className={index <= currentIndex ? 'done' : ''} onClick={() => onUpdate({ status: status.id })} title={status.label}><i style={{ '--status-color': status.color }}>{index < currentIndex ? <Check size={12} /> : index + 1}</i><span>{status.short}</span></button>)}</div></section>
    <section className="drawer-section"><div className="drawer-section-title"><h3>Versões <b>{post.versions.length}</b></h3></div><div className="versions-list">{[...post.versions].reverse().map((version, index) => <div className="version-row" key={version.id}><img src={version.previewUrl} alt="" /><div><strong>{version.label}</strong><span>v{version.number} · {new Date(version.createdAt).toLocaleDateString('pt-BR')}</span></div>{index === 0 && <em>ATUAL</em>}</div>)}{!post.versions.length && <p className="empty-copy">Envie a primeira versão para iniciar o histórico.</p>}</div><form className="upload-form" onSubmit={onUpload}><label><ImagePlus size={18} /><span>Escolher nova versão</span><input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/gif" required /></label><input name="label" placeholder={`Versão ${post.versions.length + 1}`} /><button className="secondary-button">Enviar versão</button></form></section>
    {post.caption && <section className="drawer-section"><h3>Legenda / observações</h3><p className="caption-copy">{post.caption}</p></section>}
  </div><div className="drawer-footer"><button className="secondary-button" onClick={() => onUpdate({ status: 'revisao' })}>Solicitar revisão</button><button className="approve-button" onClick={() => onUpdate({ status: 'aprovado' })}><Check size={17} /> Marcar como aprovado</button></div></aside></div>;
}

export default App;
