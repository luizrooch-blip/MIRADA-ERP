import React, { useState, useMemo } from 'react';
import { useDb } from '../context/DbContext';
import { useSubscription } from '../hooks/useSubscription';
import { Client, ClientType, ClientAddress } from '../types/erp';
import {
  Plus, Edit3, Trash2, Users, MapPin, Phone, Mail,
  Briefcase, FileText, ShoppingBag, DollarSign, Eye,
  ArrowLeft, Building, Star, Check, Loader2, Landmark
} from 'lucide-react';
import { toast } from './Toast';
import { Pagination } from './Pagination';
import { ConfirmDialog, PageHeader, FilterBar, EmptyState, Button, Badge, Card, StatCard, Alert } from './ui';
import { MotionReveal } from './ui/MotionPrimitives';
import { formatDateBR } from '../utils/date';

const inputClass =
  'w-full px-3.5 py-2.5 text-xs rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)] transition-colors';

const smallInputClass =
  'w-full px-3 py-2 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)] transition-colors';

const fetchCepData = async (cep: string) => {
  const cleanCep = cep.replace(/\D/g, '');
  if (cleanCep.length !== 8) return null;
  try {
    const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.erro) return null;
    return {
      street: data.logradouro || '',
      neighborhood: data.bairro || '',
      city: data.localidade || '',
      state: data.uf || ''
    };
  } catch (error) {
    console.error('Erro ao buscar CEP:', error);
    return null;
  }
};

const fetchCnpjData = async (cnpj: string) => {
  const cleanCnpj = cnpj.replace(/\D/g, '');
  if (cleanCnpj.length !== 14) return null;
  try {
    const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cleanCnpj}`);
    if (!res.ok) return null;
    const data = await res.json();
    return {
      name: data.razao_social || '',
      nomeFantasia: data.nome_fantasia || '',
      phone: data.ddd_telefone_1 || data.telefone || '',
      email: data.email || '',
      cep: data.cep || '',
      street: data.logradouro || '',
      number: data.numero || '',
      neighborhood: data.bairro || '',
      city: data.municipio || '',
      state: data.uf || ''
    };
  } catch (error) {
    console.error('Erro ao buscar CNPJ:', error);
    return null;
  }
};

export const ClientsView: React.FC = () => {
  const { clients, orders, quotes, addClient, updateClient, deleteClient } = useDb();
  const { isExpired } = useSubscription();

  const [activeScreen, setActiveScreen] = useState<'list' | 'add' | 'edit' | 'detail' | 'delete-confirm'>('list');

  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState<'all' | 'PF' | 'PJ'>('all');

  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null);

  const [formType, setFormType] = useState<ClientType>('PF');
  const [formData, setFormData] = useState({
    name: '',
    cpf: '',
    cnpj: '',
    email: '',
    phone: '',
    whatsapp: '',
    nomeFantasia: '',
    responsavel: ''
  });

  const [addressesList, setAddressesList] = useState<ClientAddress[]>([]);

  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addressCep, setAddressCep] = useState('');
  const [addressStreet, setAddressStreet] = useState('');
  const [addressNumber, setAddressNumber] = useState('');
  const [addressComplement, setAddressComplement] = useState('');
  const [addressNeighborhood, setAddressNeighborhood] = useState('');
  const [addressCity, setAddressCity] = useState('');
  const [addressState, setAddressState] = useState('');
  const [addressLabel, setAddressLabel] = useState('Entrega');
  const [addressIsMain, setAddressIsMain] = useState(false);

  const [isSearchingCep, setIsSearchingCep] = useState(false);
  const [isSearchingCnpj, setIsSearchingCnpj] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(6);

  const activeClients = useMemo(() => clients.filter(c => !c.isDeleted), [clients]);

  const clientKpis = useMemo(() => {
    const pfCount = activeClients.filter(c => c.type === 'PF').length;
    const pjCount = activeClients.filter(c => c.type === 'PJ').length;
    const totalRevenue = orders
      .filter(o => !o.isDeleted && !o.isCancelled && o.status !== 'cancelled')
      .reduce((sum, o) => sum + (o.totalValue || 0), 0);
    return {
      totalCount: activeClients.length,
      pfCount,
      pjCount,
      totalRevenue,
    };
  }, [activeClients, orders]);

  const filteredClients = activeClients.filter(c => {
    const matchesSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase()) ||
      (c.phone && c.phone.includes(search)) ||
      (c.cnpj && c.cnpj.includes(search)) ||
      (c.cpf && c.cpf.includes(search));
    const matchesType = selectedType === 'all' || c.type === selectedType;
    return matchesSearch && matchesType;
  });

  const paginatedClients = filteredClients.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const getClientStats = (clientId: string) => {
    const clientOrders = orders.filter(o => !o.isDeleted && o.clientId === clientId);
    const activeClientOrders = clientOrders.filter(o => !o.isCancelled && o.status !== 'cancelled');
    const clientQuotes = quotes.filter(q => !q.isDeleted && q.clientId === clientId);
    const totalSpent = activeClientOrders.reduce((sum, o) => sum + o.totalValue, 0);
    const ticketMedio = activeClientOrders.length > 0 ? totalSpent / activeClientOrders.length : 0;
    const openValue = activeClientOrders
      .filter(o => o.status !== 'completed')
      .reduce((sum, o) => sum + o.totalValue, 0);

    return {
      ordersCount: activeClientOrders.length,
      quotesCount: clientQuotes.length,
      totalSpent,
      ticketMedio,
      openValue,
      orders: clientOrders,
      quotes: clientQuotes
    };
  };

  const clearAddressSubForm = () => {
    setEditingAddressId(null);
    setAddressCep('');
    setAddressStreet('');
    setAddressNumber('');
    setAddressComplement('');
    setAddressNeighborhood('');
    setAddressCity('');
    setAddressState('');
    setAddressLabel('Entrega');
    setAddressIsMain(false);
  };

  const handleOpenAdd = () => {
    if (isExpired) {
      toast.error('Assinatura Expirada', 'O cadastro de novos contatos requer regularização da assinatura. Seus clientes, pedidos e histórico continuam 100% preservados.');
      return;
    }

    setFormType('PF');
    setFormData({
      name: '',
      cpf: '',
      cnpj: '',
      email: '',
      phone: '',
      whatsapp: '',
      nomeFantasia: '',
      responsavel: ''
    });
    setAddressesList([]);
    clearAddressSubForm();
    setActiveScreen('add');
  };

  const handleOpenEdit = (client: Client) => {
    setSelectedClient(client);
    setFormType(client.type);
    setFormData({
      name: client.name,
      cpf: client.cpf || '',
      cnpj: client.cnpj || '',
      email: client.email,
      phone: client.phone,
      whatsapp: client.whatsapp,
      nomeFantasia: client.nomeFantasia || '',
      responsavel: client.responsavel || ''
    });

    const initialAddresses = [...(client.addresses || [])];
    if (initialAddresses.length === 0 && client.street) {
      initialAddresses.push({
        id: 'legacy-main',
        cep: client.cep || '',
        street: client.street || '',
        number: client.number || '',
        complement: client.complement || '',
        neighborhood: client.neighborhood || '',
        city: client.city || '',
        state: client.state || '',
        isMain: true,
        label: 'Entrega'
      });
    }
    setAddressesList(initialAddresses);
    clearAddressSubForm();
    setActiveScreen('edit');
  };

  const handleViewDetail = (client: Client) => {
    setSelectedClient(client);
    setActiveScreen('detail');
  };

  const handleDeleteTrigger = (client: Client) => {
    setClientToDelete(client);
  };

  const handleCnpjSearch = async () => {
    const clean = formData.cnpj.replace(/\D/g, '');
    if (clean.length !== 14) {
      toast.error('Validação', 'CNPJ inválido. Digite 14 números.');
      return;
    }
    setIsSearchingCnpj(true);
    const data = await fetchCnpjData(clean);
    setIsSearchingCnpj(false);
    if (data) {
      setFormData(prev => ({
        ...prev,
        name: data.name || prev.name,
        nomeFantasia: data.nomeFantasia || prev.nomeFantasia,
        email: data.email || prev.email,
        phone: data.phone || prev.phone,
        whatsapp: data.phone || prev.whatsapp,
      }));

      if (data.cep && data.street) {
        const cnpjAddr: ClientAddress = {
          id: 'cnpj-addr-' + Date.now(),
          cep: data.cep,
          street: data.street,
          number: data.number || '',
          complement: '',
          neighborhood: data.neighborhood,
          city: data.city,
          state: data.state,
          isMain: true,
          label: 'Sede'
        };
        setAddressesList(prev => {
          const reset = prev.map(a => ({ ...a, isMain: false }));
          return [...reset, cnpjAddr];
        });
        toast.success('Empresa Encontrada!', 'Dados e endereço da sede preenchidos!');
      } else {
        toast.success('Empresa Encontrada!', 'Dados preenchidos com sucesso.');
      }
    } else {
      toast.error('Não Encontrado', 'Não foi possível buscar dados para este CNPJ.');
    }
  };

  const handleCepChange = async (val: string) => {
    setAddressCep(val);
    const clean = val.replace(/\D/g, '');
    if (clean.length === 8) {
      setIsSearchingCep(true);
      const data = await fetchCepData(clean);
      setIsSearchingCep(false);
      if (data) {
        setAddressStreet(data.street);
        setAddressNeighborhood(data.neighborhood);
        setAddressCity(data.city);
        setAddressState(data.state);
        toast.success('CEP Encontrado!', 'Endereço preenchido automaticamente.');
      } else {
        toast.warning('CEP não encontrado', 'Digite o endereço manualmente se necessário.');
      }
    }
  };

  const handleManualCepSearch = async () => {
    if (!addressCep) {
      toast.error('Erro', 'Digite um CEP para buscar.');
      return;
    }
    setIsSearchingCep(true);
    const data = await fetchCepData(addressCep);
    setIsSearchingCep(false);
    if (data) {
      setAddressStreet(data.street);
      setAddressNeighborhood(data.neighborhood);
      setAddressCity(data.city);
      setAddressState(data.state);
      toast.success('CEP Encontrado!', 'Endereço preenchido automaticamente.');
    } else {
      toast.error('Não encontrado', 'CEP não localizado.');
    }
  };

  const handleAddAddressToList = () => {
    if (!addressStreet || !addressCity || !addressState) {
      toast.error('Erro', 'Rua, Cidade e Estado são obrigatórios.');
      return;
    }

    const newAddr: ClientAddress = {
      id: editingAddressId || 'addr-' + Date.now(),
      cep: addressCep,
      street: addressStreet,
      number: addressNumber,
      complement: addressComplement,
      neighborhood: addressNeighborhood,
      city: addressCity,
      state: addressState.toUpperCase().substring(0, 2),
      isMain: addressIsMain || addressesList.length === 0,
      label: addressLabel || 'Entrega'
    };

    setAddressesList(prev => {
      let updated = [...prev];
      if (editingAddressId) {
        updated = updated.map(a => a.id === editingAddressId ? newAddr : a);
      } else {
        updated.push(newAddr);
      }

      if (newAddr.isMain) {
        updated = updated.map(a => a.id === newAddr.id ? { ...a, isMain: true } : { ...a, isMain: false });
      }
      return updated;
    });

    clearAddressSubForm();
    toast.success(editingAddressId ? 'Endereço atualizado!' : 'Endereço adicionado à lista!');
  };

  const handleEditAddressFromList = (addr: ClientAddress) => {
    setEditingAddressId(addr.id);
    setAddressCep(addr.cep);
    setAddressStreet(addr.street);
    setAddressNumber(addr.number);
    setAddressComplement(addr.complement || '');
    setAddressNeighborhood(addr.neighborhood);
    setAddressCity(addr.city);
    setAddressState(addr.state);
    setAddressLabel(addr.label || 'Entrega');
    setAddressIsMain(addr.isMain);
  };

  const handleRemoveAddressFromList = (id: string) => {
    setAddressesList(prev => {
      const filtered = prev.filter(a => a.id !== id);
      if (filtered.length > 0 && !filtered.some(a => a.isMain)) {
        filtered[0] = { ...filtered[0], isMain: true };
      }
      return filtered;
    });
    toast.warning('Endereço removido.');
  };

  const handleSetMainAddress = (id: string) => {
    setAddressesList(prev => prev.map(a => ({
      ...a,
      isMain: a.id === id
    })));
    toast.success('Endereço principal atualizado!');
  };

  const handleSaveAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) {
      toast.error('Validação', 'Nome/Razão Social é obrigatório.');
      return;
    }

    const mainAddress = addressesList.find(a => a.isMain) || addressesList[0];

    addClient({
      type: formType,
      name: formData.name,
      cpf: formType === 'PF' ? formData.cpf : undefined,
      cnpj: formType === 'PJ' ? formData.cnpj : undefined,
      email: formData.email,
      phone: formData.phone,
      whatsapp: formData.whatsapp,
      nomeFantasia: formType === 'PJ' ? formData.nomeFantasia : undefined,
      responsavel: formType === 'PJ' ? formData.responsavel : undefined,

      cep: mainAddress?.cep || '',
      street: mainAddress?.street || '',
      number: mainAddress?.number || '',
      complement: mainAddress?.complement || '',
      neighborhood: mainAddress?.neighborhood || '',
      city: mainAddress?.city || '',
      state: mainAddress?.state || '',
      addresses: addressesList
    });

    toast.success('Cliente adicionado!', `O contato ${formData.name} foi criado.`);
    setActiveScreen('list');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;

    const mainAddress = addressesList.find(a => a.isMain) || addressesList[0];

    updateClient(selectedClient.id, {
      type: formType,
      name: formData.name,
      cpf: formType === 'PF' ? formData.cpf : undefined,
      cnpj: formType === 'PJ' ? formData.cnpj : undefined,
      email: formData.email,
      phone: formData.phone,
      whatsapp: formData.whatsapp,
      nomeFantasia: formType === 'PJ' ? formData.nomeFantasia : undefined,
      responsavel: formType === 'PJ' ? formData.responsavel : undefined,

      cep: mainAddress?.cep || '',
      street: mainAddress?.street || '',
      number: mainAddress?.number || '',
      complement: mainAddress?.complement || '',
      neighborhood: mainAddress?.neighborhood || '',
      city: mainAddress?.city || '',
      state: mainAddress?.state || '',
      addresses: addressesList
    });

    toast.success('Cliente salvo!', `Os dados de ${formData.name} foram atualizados.`);
    setActiveScreen('list');
  };

  return (
    <div className="space-y-6">

      {/* 1. LIST SCREEN */}
      {activeScreen === 'list' && (
        <div className="space-y-6 animate-slide-in-up">
          {isExpired && (
            <Alert variant="error" title="Modo Somente-Leitura (Assinatura Expirada)">
              Todos os seus clientes, contatos e endereços continuam 100% preservados. O cadastro de novos clientes está pausado até a regularização do plano.
            </Alert>
          )}

          <PageHeader
            title="Clientes & Paróquias"
            description="Gestão integrada de fiéis, congregações, contatos e histórico de encomendas"
            actions={
              <Button
                variant="primary"
                onClick={handleOpenAdd}
                disabled={isExpired}
                icon={<Plus size={15} />}
                title={isExpired ? 'Assinatura expirada: regularize para cadastrar novos clientes' : 'Novo Cliente'}
              >
                Novo Cliente
              </Button>
            }
          />

          <MotionReveal delay={0.04} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatCard
              title="Base de Clientes"
              value={clientKpis.totalCount}
              subtitle="Cadastros ativos"
              icon={<Users size={18} />}
            />
            <StatCard
              title="Pessoa Física (PF)"
              value={clientKpis.pfCount}
              subtitle="Consumidores finais"
              variant="emerald"
              icon={<Users size={18} />}
            />
            <StatCard
              title="Pessoa Jurídica (PJ)"
              value={clientKpis.pjCount}
              subtitle="Paróquias e instituições"
              variant="sky"
              icon={<Building size={18} />}
            />
            <StatCard
              title="Carteira Histórica"
              value={`R$ ${clientKpis.totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
              subtitle="Faturamento acumulado"
              variant="gold"
              icon={<DollarSign size={18} />}
            />
          </MotionReveal>

          <FilterBar
            searchQuery={search}
            onSearchChange={(q) => { setSearch(q); setCurrentPage(1); }}
            searchPlaceholder="Buscar por nome, e-mail, telefone, CPF, CNPJ..."
            segmentedOptions={[
              { id: 'all', label: 'Todos os Clientes' },
              { id: 'PF', label: 'Pessoa Física (PF)' },
              { id: 'PJ', label: 'Pessoa Jurídica (PJ)' },
            ]}
            selectedSegment={selectedType}
            onSegmentChange={(id) => { setSelectedType(id as 'all' | 'PF' | 'PJ'); setCurrentPage(1); }}
            resultCount={filteredClients.length}
          />

          <MotionReveal delay={0.08}>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {paginatedClients.map(client => {
                const stats = getClientStats(client.id);
                const mainAddr = client.addresses?.find(a => a.isMain) || client;

                return (
                  <Card key={client.id} hoverable className="flex flex-col justify-between space-y-4">
                    <div>
                      <div className="flex justify-between items-center">
                        <Badge variant={client.type === 'PJ' ? 'info' : 'emerald'} size="sm">
                          {client.type === 'PJ' ? 'Pessoa Jurídica' : 'Pessoa Física'}
                        </Badge>
                        <span className="text-[10px] font-mono text-[var(--fg-subtle)]">
                          ID: {client.id.substring(7, 11)}
                        </span>
                      </div>

                      <div className="mt-3">
                        <h3 className="font-bold text-sm text-[var(--fg)] truncate">{client.name}</h3>
                        {client.type === 'PJ' && client.nomeFantasia && (
                          <p className="text-[11px] text-[var(--fg-secondary)] font-semibold truncate mt-0.5">{client.nomeFantasia}</p>
                        )}
                        {client.type === 'PJ' && client.responsavel && (
                          <p className="text-[11px] text-[var(--fg-muted)] mt-1 flex items-center gap-1.5 font-medium">
                            <Briefcase size={11} /> Resp: {client.responsavel}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 space-y-2 text-[11px] font-medium text-[var(--fg-secondary)]">
                        <p className="flex items-center gap-2 truncate">
                          <Mail size={12} className="text-[var(--fg-subtle)] shrink-0" /> {client.email || 'Sem e-mail'}
                        </p>
                        <p className="flex items-center gap-2 truncate">
                          <Phone size={12} className="text-[var(--fg-subtle)] shrink-0" /> {client.whatsapp || client.phone || 'Sem telefone'}
                        </p>
                        {mainAddr.city && (
                          <p className="flex items-center gap-2 truncate">
                            <MapPin size={12} className="text-[var(--fg-subtle)] shrink-0" /> {mainAddr.city} - {mainAddr.state}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4 pt-4 border-t border-[var(--border-subtle)]">
                        <div className="p-2 bg-[var(--surface-subtle)] rounded-xl text-center">
                          <p className="text-[9px] font-bold text-[var(--fg-subtle)] uppercase tracking-wider">Pedidos</p>
                          <p className="text-xs font-black text-[var(--fg)] mt-1 font-mono tabular-nums">{stats.ordersCount}</p>
                        </div>
                        <div className="p-2 bg-[var(--surface-subtle)] rounded-xl text-center">
                          <p className="text-[9px] font-bold text-[var(--fg-subtle)] uppercase tracking-wider">Total Compras</p>
                          <p className="text-xs font-black text-[var(--fg)] mt-1 font-mono tabular-nums">
                            R$ {stats.totalSpent.toFixed(0)}
                          </p>
                        </div>
                        <div className="p-2 bg-[var(--surface-subtle)] rounded-xl text-center">
                          <p className="text-[9px] font-bold text-[var(--fg-subtle)] uppercase tracking-wider">Ticket Médio</p>
                          <p className="text-xs font-black text-[var(--fg)] mt-1 font-mono tabular-nums">
                            R$ {stats.ticketMedio.toFixed(0)}
                          </p>
                        </div>
                        <div className="p-2 bg-[var(--surface-subtle)] rounded-xl text-center">
                          <p className="text-[9px] font-bold text-[var(--fg-subtle)] uppercase tracking-wider">Em Aberto</p>
                          <p className="text-xs font-black text-rose-600 dark:text-rose-400 mt-1 font-mono tabular-nums">
                            R$ {stats.openValue.toFixed(0)}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => handleViewDetail(client)}
                        leftIcon={<Eye size={13} />}
                        className="min-h-[36px]"
                      >
                        Ver Histórico
                      </Button>

                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(client)}
                          className="w-9 h-9 flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--fg-secondary)] hover:text-[var(--primary)] cursor-pointer transition-all active:scale-95"
                          title="Editar"
                          aria-label="Editar cliente"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTrigger(client)}
                          className="w-9 h-9 flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-rose-500/10 text-[var(--fg-secondary)] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer transition-all active:scale-95"
                          title="Excluir"
                          aria-label="Arquivar cliente"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </Card>
                );
              })}

              {filteredClients.length === 0 && (
                <div className="col-span-1 md:col-span-2 lg:col-span-3">
                  <EmptyState
                    icon={<Users size={28} />}
                    title="Nenhum cliente encontrado"
                    description={search || selectedType !== 'all' ? 'Tente ajustar os filtros ou termo de busca.' : 'Comece cadastrando seu primeiro cliente ou comunidade religiosa.'}
                    actionLabel={!isExpired && !search ? 'Cadastrar Primeiro Cliente' : undefined}
                    onAction={!isExpired && !search ? handleOpenAdd : undefined}
                  />
                </div>
              )}
            </div>
          </MotionReveal>

          <Pagination
            currentPage={currentPage}
            totalPages={Math.ceil(filteredClients.length / itemsPerPage)}
            totalItems={filteredClients.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={(val) => { setItemsPerPage(val); setCurrentPage(1); }}
            labelSingular="cliente"
            labelPlural="clientes"
          />
        </div>
      )}

      {/* 2. ADD / EDIT SCREEN */}
      {(activeScreen === 'add' || activeScreen === 'edit') && (
        <Card padding="lg" className="max-w-4xl mx-auto space-y-6 animate-slide-in-up">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)] flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setActiveScreen('list')}
                className="w-10 h-10 flex items-center justify-center border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--fg-secondary)] rounded-xl cursor-pointer transition-all active:scale-95 shrink-0"
                aria-label="Voltar"
              >
                <ArrowLeft size={16} />
              </button>
              <div className="min-w-0">
                <h3 className="font-bold text-base sm:text-lg text-[var(--fg)] truncate">
                  {activeScreen === 'add' ? 'Cadastrar Novo Cliente' : 'Editar Ficha Cadastral'}
                </h3>
                <p className="text-xs text-[var(--fg-muted)]">Mantenha seu CRM de vendas atualizado</p>
              </div>
            </div>

            <Button variant="ghost" size="sm" onClick={() => setActiveScreen('list')} className="hidden sm:inline-flex">
              Voltar sem salvar
            </Button>
          </div>

          <form onSubmit={activeScreen === 'add' ? handleSaveAdd : handleSaveEdit} className="space-y-6 text-xs">
            <div className="bg-[var(--surface-subtle)] p-1 rounded-xl border border-[var(--border)] w-full sm:max-w-xs flex gap-1">
              <button
                type="button"
                onClick={() => setFormType('PF')}
                className={`flex-1 py-2 text-center rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  formType === 'PF'
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                Pessoa Física (PF)
              </button>
              <button
                type="button"
                onClick={() => setFormType('PJ')}
                className={`flex-1 py-2 text-center rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  formType === 'PJ'
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                Pessoa Jurídica (PJ)
              </button>
            </div>

            <div className="space-y-4">
              <h4 className="font-bold tracking-tight text-sm text-[var(--fg)] flex items-center gap-1.5 border-b border-[var(--border-subtle)] pb-2">
                <Users size={15} className="text-[var(--primary)]" /> Identificação e Contato
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {formType === 'PF' ? (
                  <>
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1.5">Nome Completo *</label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="Ex: Maria das Dores de Sousa"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1.5">CPF</label>
                      <input
                        type="text"
                        value={formData.cpf}
                        onChange={(e) => setFormData({ ...formData, cpf: e.target.value })}
                        placeholder="000.000.000-00"
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1.5">CNPJ</label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={formData.cnpj}
                          onChange={(e) => setFormData({ ...formData, cnpj: e.target.value })}
                          placeholder="00.000.000/0000-00"
                          className={`${inputClass} flex-1 font-mono`}
                        />
                        <Button
                          type="button"
                          variant="primary"
                          onClick={handleCnpjSearch}
                          isLoading={isSearchingCnpj}
                          leftIcon={<Landmark size={14} />}
                        >
                          Buscar Receita
                        </Button>
                      </div>
                      <p className="text-[10px] text-[var(--fg-muted)] mt-1">Busca automática na Receita Federal via BrasilAPI</p>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1.5">Razão Social (Nome Oficial) *</label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="Ex: Ateliê das Flores Ltda"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1.5">Nome Fantasia</label>
                      <input
                        type="text"
                        value={formData.nomeFantasia}
                        onChange={(e) => setFormData({ ...formData, nomeFantasia: e.target.value })}
                        placeholder="Ex: Ateliê Flores de Seda"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1.5">Representante Legal / Responsável</label>
                      <input
                        type="text"
                        value={formData.responsavel}
                        onChange={(e) => setFormData({ ...formData, responsavel: e.target.value })}
                        placeholder="Ex: Pe. João Batista"
                        className={inputClass}
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1.5">Endereço de E-mail</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="exemplo@ateliermaster.com"
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1.5">Telefone Comercial</label>
                    <input
                      type="text"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="(11) 4500-0000"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1.5">WhatsApp Master</label>
                    <input
                      type="text"
                      value={formData.whatsapp}
                      onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                      placeholder="(11) 98765-4321"
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t border-[var(--border-subtle)]">
              <h4 className="font-bold tracking-tight text-sm text-[var(--fg)] flex items-center gap-1.5 border-b border-[var(--border-subtle)] pb-2">
                <MapPin size={15} className="text-[var(--primary)]" /> Endereços para Remessa / Logística
              </h4>

              <div className="space-y-2">
                {addressesList.map(addr => (
                  <div
                    key={addr.id}
                    className={`p-4 rounded-2xl border flex flex-col sm:flex-row justify-between sm:items-center gap-3 transition-all ${
                      addr.isMain
                        ? 'border-[var(--primary-soft-border)] bg-[var(--primary-soft)]'
                        : 'border-[var(--border)] bg-[var(--surface)]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="neutral" size="xs" className="font-mono uppercase">
                          {addr.label || 'Entrega'}
                        </Badge>
                        {addr.isMain && (
                          <Badge variant="gold" size="xs" icon={<Star size={9} fill="currentColor" />}>
                            Principal de Entrega
                          </Badge>
                        )}
                      </div>
                      <p className="font-semibold text-[var(--fg)]">
                        {addr.street}, nº {addr.number} {addr.complement && `- ${addr.complement}`}
                      </p>
                      <p className="text-[var(--fg-muted)] text-[11px]">
                        {addr.neighborhood} — {addr.city}/{addr.state} • CEP {addr.cep}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-center shrink-0 flex-wrap">
                      {!addr.isMain && (
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => handleSetMainAddress(addr.id)}
                          className="min-h-[36px]"
                        >
                          Definir Principal
                        </Button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleEditAddressFromList(addr)}
                        className="w-9 h-9 flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--fg-secondary)] hover:text-[var(--primary)] cursor-pointer transition-all active:scale-95"
                        title="Editar"
                        aria-label="Editar endereço"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveAddressFromList(addr.id)}
                        className="w-9 h-9 flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-rose-500/10 text-[var(--fg-secondary)] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer transition-all active:scale-95"
                        title="Excluir"
                        aria-label="Excluir endereço"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}

                {addressesList.length === 0 && (
                  <p className="text-xs text-[var(--fg-muted)] italic py-3 text-center bg-[var(--surface-subtle)] border border-dashed border-[var(--border)] rounded-xl">
                    Nenhum endereço de entrega cadastrado para este cliente. Insira abaixo.
                  </p>
                )}
              </div>

              <div className="bg-[var(--surface-subtle)] border border-[var(--border)] p-5 rounded-2xl space-y-4">
                <div className="flex justify-between items-center border-b border-[var(--border-subtle)] pb-2">
                  <h5 className="font-bold tracking-tight text-xs text-[var(--fg)]">
                    {editingAddressId ? 'Editar Endereço da Lista' : 'Adicionar Novo Endereço'}
                  </h5>
                  {editingAddressId && (
                    <button
                      type="button"
                      onClick={clearAddressSubForm}
                      className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      Cancelar Edição de Endereço
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1">CEP para Busca *</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={addressCep}
                        onChange={(e) => handleCepChange(e.target.value)}
                        placeholder="00000-000"
                        className={`${smallInputClass} flex-1 font-mono`}
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="xs"
                        onClick={handleManualCepSearch}
                        disabled={isSearchingCep}
                      >
                        {isSearchingCep ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Buscar'}
                      </Button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1">Tipo de Endereço / Label</label>
                    <select
                      value={addressLabel}
                      onChange={(e) => setAddressLabel(e.target.value)}
                      className={smallInputClass}
                    >
                      <option value="Entrega">Entrega Principal</option>
                      <option value="Sede">Sede Corporativa</option>
                      <option value="Cobrança">Cobrança / Faturamento</option>
                      <option value="Residencial">Residencial</option>
                      <option value="Outro">Outro</option>
                    </select>
                  </div>

                  <div className="flex items-center pt-1 sm:pt-5 sm:pl-2">
                    <label className="flex items-center gap-2 cursor-pointer text-[var(--fg-secondary)] font-semibold text-xs py-1">
                      <input
                        type="checkbox"
                        checked={addressIsMain}
                        onChange={(e) => setAddressIsMain(e.target.checked)}
                        className="rounded border-[var(--border-strong)] accent-[var(--primary)] w-4 h-4 cursor-pointer"
                      />
                      Definir como entrega principal
                    </label>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1">Logradouro (Rua, Avenida) *</label>
                    <input
                      type="text"
                      value={addressStreet}
                      onChange={(e) => setAddressStreet(e.target.value)}
                      placeholder="Ex: Rua de Santa Clara"
                      className={smallInputClass}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1">Número *</label>
                    <input
                      type="text"
                      value={addressNumber}
                      onChange={(e) => setAddressNumber(e.target.value)}
                      placeholder="Ex: 405"
                      className={smallInputClass}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1">Complemento</label>
                    <input
                      type="text"
                      value={addressComplement}
                      onChange={(e) => setAddressComplement(e.target.value)}
                      placeholder="Ex: Bloco B, Apt 101"
                      className={smallInputClass}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1">Bairro</label>
                    <input
                      type="text"
                      value={addressNeighborhood}
                      onChange={(e) => setAddressNeighborhood(e.target.value)}
                      placeholder="Ex: Jardins"
                      className={smallInputClass}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1">Cidade *</label>
                    <input
                      type="text"
                      value={addressCity}
                      onChange={(e) => setAddressCity(e.target.value)}
                      placeholder="Ex: São Paulo"
                      className={smallInputClass}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1">Estado (UF) *</label>
                    <input
                      type="text"
                      value={addressState}
                      onChange={(e) => setAddressState(e.target.value)}
                      placeholder="Ex: SP"
                      maxLength={2}
                      className={`${smallInputClass} uppercase`}
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleAddAddressToList}
                    leftIcon={<Check size={12} />}
                  >
                    {editingAddressId ? 'Atualizar Endereço na Lista' : 'Salvar Endereço na Lista'}
                  </Button>
                </div>
              </div>
            </div>

            <div className="pt-5 border-t border-[var(--border-subtle)] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3">
              <Button type="button" variant="outline" onClick={() => setActiveScreen('list')}>
                Cancelar
              </Button>
              <Button type="submit" variant="primary">
                {activeScreen === 'add' ? 'Adicionar Novo Cliente' : 'Salvar Alterações'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* 3. DETAIL VIEW SCREEN */}
      {activeScreen === 'detail' && selectedClient && (
        <Card padding="lg" className="max-w-4xl mx-auto space-y-6 animate-slide-in-up">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)] flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setActiveScreen('list')}
                className="w-10 h-10 flex items-center justify-center border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--fg-secondary)] rounded-xl cursor-pointer transition-all active:scale-95 shrink-0"
                aria-label="Voltar"
              >
                <ArrowLeft size={16} />
              </button>
              <div className="min-w-0">
                <h3 className="font-bold tracking-tight text-base sm:text-lg text-[var(--fg)] truncate">Histórico & Dossiê do Cliente</h3>
                <p className="text-xs text-[var(--fg-muted)]">Visualização de compras, pedidos e endereços</p>
              </div>
            </div>

            <Button variant="outline" size="sm" onClick={() => setActiveScreen('list')} className="hidden sm:inline-flex">
              Voltar ao Catálogo
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-[var(--surface-subtle)] p-5 rounded-2xl border border-[var(--border)]">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant={selectedClient.type === 'PJ' ? 'info' : 'emerald'} size="xs">
                  {selectedClient.type === 'PJ' ? 'PESSOA JURÍDICA' : 'PESSOA FÍSICA'}
                </Badge>
                <span className="text-[10px] font-mono text-[var(--fg-muted)]">
                  ID: {selectedClient.id.substring(7, 12)}
                </span>
              </div>
              <h4 className="font-bold tracking-tight text-base text-[var(--fg)] leading-tight">{selectedClient.name}</h4>
              {selectedClient.nomeFantasia && (
                <p className="text-xs text-[var(--fg-secondary)] font-semibold">{selectedClient.nomeFantasia}</p>
              )}
              {selectedClient.responsavel && (
                <p className="text-xs text-[var(--fg-muted)] flex items-center gap-1.5">
                  <Briefcase size={12} /> Resp: {selectedClient.responsavel}
                </p>
              )}
              <div className="text-xs space-y-1.5 text-[var(--fg-secondary)] pt-2 border-t border-[var(--border-subtle)]">
                <p className="flex items-center gap-2">
                  <Mail size={12} className="text-[var(--fg-subtle)]" /> {selectedClient.email || 'Não informado'}
                </p>
                <p className="flex items-center gap-2">
                  <Phone size={12} className="text-[var(--fg-subtle)]" /> {selectedClient.whatsapp || selectedClient.phone || 'Não informado'}
                </p>
                {selectedClient.cpf && <p className="font-mono text-[11px] text-[var(--fg-muted)]">CPF: {selectedClient.cpf}</p>}
                {selectedClient.cnpj && <p className="font-mono text-[11px] text-[var(--fg-muted)]">CNPJ: {selectedClient.cnpj}</p>}
              </div>
            </div>

            <div className="space-y-3 border-t md:border-t-0 md:border-l border-[var(--border-subtle)] pt-4 md:pt-0 md:pl-6">
              <h5 className="font-bold tracking-tight text-xs text-[var(--fg)] flex items-center gap-1.5">
                <MapPin size={13} className="text-[var(--primary)]" /> Endereços de Remessa ({selectedClient.addresses?.length || (selectedClient.street ? 1 : 0)})
              </h5>

              <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                {selectedClient.addresses && selectedClient.addresses.length > 0 ? (
                  selectedClient.addresses.map(addr => (
                    <div
                      key={addr.id}
                      className={`p-2.5 rounded-xl border text-[11px] ${
                        addr.isMain
                          ? 'border-[var(--primary-soft-border)] bg-[var(--primary-soft)]'
                          : 'border-[var(--border)] bg-[var(--surface)]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[9px] text-[var(--fg-muted)] uppercase">{addr.label || 'Entrega'}</span>
                        {addr.isMain && <span className="text-[9px] font-black text-[var(--primary)]">PRINCIPAL</span>}
                      </div>
                      <p className="font-medium text-[var(--fg)] mt-1">
                        {addr.street}, nº {addr.number} {addr.complement && `(${addr.complement})`}
                      </p>
                      <p className="text-[var(--fg-muted)]">{addr.neighborhood} — {addr.city}/{addr.state} • CEP {addr.cep}</p>
                    </div>
                  ))
                ) : selectedClient.street ? (
                  <div className="p-2.5 rounded-xl border border-[var(--primary-soft-border)] bg-[var(--primary-soft)] text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[9px] text-[var(--fg-muted)] uppercase">Entrega</span>
                      <span className="text-[9px] font-black text-[var(--primary)]">PRINCIPAL</span>
                    </div>
                    <p className="font-medium text-[var(--fg)] mt-1">
                      {selectedClient.street}, nº {selectedClient.number} {selectedClient.complement && `(${selectedClient.complement})`}
                    </p>
                    <p className="text-[var(--fg-muted)]">{selectedClient.neighborhood} — {selectedClient.city}/{selectedClient.state} • CEP {selectedClient.cep}</p>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--fg-muted)] italic">Nenhum endereço cadastrado para remessa.</p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            <StatCard
              title="Pedidos Realizados"
              value={getClientStats(selectedClient.id).ordersCount}
              subtitle="Acúmulo histórico"
            />
            <StatCard
              title="Total Comprado"
              value={`R$ ${getClientStats(selectedClient.id).totalSpent.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
              subtitle="Faturamento gerado"
              variant="gold"
            />
            <StatCard
              title="Ticket Médio"
              value={`R$ ${getClientStats(selectedClient.id).ticketMedio.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
              subtitle="Valor médio por pedido"
            />
            <StatCard
              title="Saldo em Aberto"
              value={`R$ ${getClientStats(selectedClient.id).openValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
              subtitle="Pedidos pendentes"
              variant={getClientStats(selectedClient.id).openValue > 0 ? 'rose' : 'default'}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 text-xs">
            <Card className="space-y-4">
              <h4 className="font-bold tracking-tight text-sm text-[var(--fg)] uppercase flex items-center gap-1.5 border-b border-[var(--border-subtle)] pb-2.5">
                <ShoppingBag size={14} className="text-[var(--primary)]" /> Histórico de Pedidos ({getClientStats(selectedClient.id).ordersCount})
              </h4>

              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {getClientStats(selectedClient.id).orders.map(order => (
                  <div key={order.id} className="flex justify-between items-center gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] transition-colors">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[var(--fg)] truncate font-mono">{order.orderNumber}</p>
                      <p className="text-[11px] text-[var(--fg-muted)] mt-0.5 truncate">
                        Vencimento: {formatDateBR(order.dueDate, 'S/D')} | {order.productionProgress}%
                      </p>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <p className="font-bold font-mono tabular-nums text-[var(--fg)]">
                        R$ {order.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </p>
                      <Badge variant={order.isCancelled || order.status === 'cancelled' ? 'danger' : 'gold'} size="xs">
                        {order.isCancelled || order.status === 'cancelled' ? 'Cancelado' : order.status}
                      </Badge>
                    </div>
                  </div>
                ))}
                {getClientStats(selectedClient.id).orders.length === 0 && (
                  <p className="text-xs text-[var(--fg-muted)] italic py-8 text-center bg-[var(--surface-subtle)] rounded-xl border border-[var(--border)]">
                    Nenhum pedido praticado com este cliente ainda.
                  </p>
                )}
              </div>
            </Card>

            <Card className="space-y-4">
              <h4 className="font-bold tracking-tight text-sm text-[var(--fg)] uppercase flex items-center gap-1.5 border-b border-[var(--border-subtle)] pb-2.5">
                <FileText size={14} className="text-[var(--primary)]" /> Histórico de Orçamentos ({getClientStats(selectedClient.id).quotesCount})
              </h4>

              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {getClientStats(selectedClient.id).quotes.map(quote => (
                  <div key={quote.id} className="flex justify-between items-center gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] transition-colors">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[var(--fg)] truncate font-mono">
                        Orçamento #{quote.quoteNumber || quote.id.substring(6, 11).toUpperCase()}
                      </p>
                      <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">Emissão: {formatDateBR(quote.date, 'S/D')}</p>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <p className="font-bold font-mono tabular-nums text-[var(--fg)]">
                        R$ {quote.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </p>
                      <Badge variant="info" size="xs">{quote.status}</Badge>
                    </div>
                  </div>
                ))}
                {getClientStats(selectedClient.id).quotes.length === 0 && (
                  <p className="text-xs text-[var(--fg-muted)] italic py-8 text-center bg-[var(--surface-subtle)] rounded-xl border border-[var(--border)]">
                    Nenhum orçamento emitido para este cliente.
                  </p>
                )}
              </div>
            </Card>
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-end">
            <Button variant="primary" onClick={() => setActiveScreen('list')}>
              Retornar ao CRM
            </Button>
          </div>
        </Card>
      )}

      {/* 4. DELETE / ARCHIVE CONFIRMATION DIALOG */}
      <ConfirmDialog
        isOpen={Boolean(clientToDelete)}
        onClose={() => setClientToDelete(null)}
        onConfirm={() => {
          if (clientToDelete) {
            deleteClient(clientToDelete.id);
            toast.warning('Cliente arquivado', `Contato "${clientToDelete.name}" foi arquivado.`);
            setClientToDelete(null);
          }
        }}
        title="Confirmar Arquivamento"
        description={
          clientToDelete ? (
            <div className="space-y-2">
              <p>
                Deseja realmente arquivar o cliente <strong className="text-[var(--fg)]">"{clientToDelete.name}"</strong>? O registro não será mais exibido nas listas ativas de pedidos e orçamentos.
              </p>
              <div className="p-2.5 bg-[var(--surface-subtle)] rounded-xl border border-[var(--border)] text-[11px] text-[var(--fg-secondary)] font-mono tabular-nums">
                <span>Compras acumuladas: <strong>R$ {getClientStats(clientToDelete.id).totalSpent.toFixed(2)}</strong></span>
                <span className="mx-2">•</span>
                <span>Pedidos: <strong>{getClientStats(clientToDelete.id).ordersCount}</strong></span>
              </div>
            </div>
          ) : null
        }
        confirmText="Confirmar e Arquivar"
        variant="danger"
      />

    </div>
  );
};
