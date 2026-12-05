const pad = (value) => String(value).padStart(2, '0');

function dateThisMonth(day) {
  const now = new Date();
  const safeDay = Math.min(day, new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate());
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(safeDay)}`;
}

export function createSeed() {
  const createdAt = new Date().toISOString();
  return {
    clients: [
      { id: 'client-lume', name: 'Lume Café', color: '#ff6b4a', initials: 'LC', active: true, createdAt },
      { id: 'client-verde', name: 'Verde Vivo', color: '#26a66f', initials: 'VV', active: true, createdAt },
      { id: 'client-nexo', name: 'Nexo Arquitetura', color: '#7568e8', initials: 'NA', active: true, createdAt }
    ],
    posts: [
      {
        id: 'post-lume-lancamento', clientId: 'client-lume', title: 'Lançamento do blend verão',
        scheduledDate: dateThisMonth(4), scheduledTime: '10:00', channel: 'Instagram', format: 'Carrossel',
        status: 'revisao', caption: 'Um novo sabor está chegando. ☕', priority: 'alta',
        createdAt, updatedAt: createdAt,
        versions: [
          { id: 'v-lume-1', number: 1, label: 'Conceito inicial', note: 'Primeira direção visual', previewUrl: '/demo/lume-v1.svg', createdAt },
          { id: 'v-lume-2', number: 2, label: 'Ajuste de tipografia', note: 'Fonte e contraste revisados', previewUrl: '/demo/lume-v2.svg', createdAt }
        ]
      },
      {
        id: 'post-verde-dicas', clientId: 'client-verde', title: '5 plantas para apartamento',
        scheduledDate: dateThisMonth(8), scheduledTime: '18:30', channel: 'Instagram', format: 'Carrossel',
        status: 'finalizacao', caption: 'Verde também cabe em espaços pequenos.', priority: 'media',
        createdAt, updatedAt: createdAt,
        versions: [{ id: 'v-verde-1', number: 1, label: 'Layout principal', note: '', previewUrl: '/demo/verde-v1.svg', createdAt }]
      },
      {
        id: 'post-nexo-projeto', clientId: 'client-nexo', title: 'Projeto Casa Horizonte',
        scheduledDate: dateThisMonth(8), scheduledTime: '12:00', channel: 'LinkedIn', format: 'Imagem',
        status: 'aprovado', caption: 'Linhas que acolhem e conectam.', priority: 'media',
        createdAt, updatedAt: createdAt,
        versions: [{ id: 'v-nexo-1', number: 1, label: 'Versão aprovada', note: 'Aprovado pelo cliente', previewUrl: '/demo/nexo-v1.svg', createdAt }]
      },
      {
        id: 'post-lume-stories', clientId: 'client-lume', title: 'Bastidores da torra',
        scheduledDate: dateThisMonth(13), scheduledTime: '09:00', channel: 'Instagram', format: 'Stories',
        status: 'esboco', caption: '', priority: 'baixa', createdAt, updatedAt: createdAt,
        versions: [{ id: 'v-lume-3', number: 1, label: 'Storyboard', note: '', previewUrl: '/demo/lume-story.svg', createdAt }]
      },
      {
        id: 'post-verde-reels', clientId: 'client-verde', title: 'Rotina de cuidados',
        scheduledDate: dateThisMonth(19), scheduledTime: '19:00', channel: 'Instagram', format: 'Reels',
        status: 'brainstorm', caption: '', priority: 'media', createdAt, updatedAt: createdAt, versions: []
      },
      {
        id: 'post-nexo-quote', clientId: 'client-nexo', title: 'Arquitetura que respira',
        scheduledDate: dateThisMonth(25), scheduledTime: '11:30', channel: 'Instagram', format: 'Imagem',
        status: 'lineart', caption: '', priority: 'baixa', createdAt, updatedAt: createdAt,
        versions: [{ id: 'v-nexo-2', number: 1, label: 'Composição', note: '', previewUrl: '/demo/nexo-quote.svg', createdAt }]
      }
    ]
  };
}
