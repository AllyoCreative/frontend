export type BriefFamilyId = 'social' | 'video' | 'web' | 'deck' | 'brand'

export interface BriefQuestionDef {
  id: string
  gapLabel: string
  question: string
  section: 'open' | 'technical' | 'reference' | 'layout' | 'copy'
  kind: 'choice' | 'text'
  options?: string[]
  placeholder?: string
  summaryPrefix: string
}

export interface BriefFamilyTemplate {
  id: BriefFamilyId
  label: string
  serviceName: string
  defaultDeliverable: string
  defaultObjective: string
  defaultCreativeDirection: string
  questions: BriefQuestionDef[]
}

export const BRIEF_FAMILY_TEMPLATES: Record<BriefFamilyId, BriefFamilyTemplate> = {
  social: {
    id: 'social',
    label: 'Pacote de posts sociais',
    serviceName: 'Redes Sociais',
    defaultDeliverable: 'Pacote de criativos para redes sociais',
    defaultObjective: 'Aumentar reconhecimento de marca e gerar cliques qualificados no feed.',
    defaultCreativeDirection: 'Tratamento visual limpo, direto e de alto contraste, alinhado ao Brand Kit da marca.',
    questions: [
      {
        id: 'channel',
        gapLabel: 'GAP - Confirme os canais e posicionamentos',
        question: 'Para qual canal estes posts devem ser desenhados?',
        section: 'open',
        kind: 'choice',
        options: ['Instagram (Feed + Stories)', 'LinkedIn', 'Meta Ads (Instagram + Facebook)'],
        summaryPrefix: 'Canal de distribuição',
      },
      {
        id: 'dimensions',
        gapLabel: 'GAP - Especifique dimensões, proporções e versões por posicionamento',
        question: 'Quais dimensões cada peça deve usar?',
        section: 'open',
        kind: 'choice',
        options: ['1080 × 1350 px (Feed 4:5)', '1080 × 1920 px (Stories 9:16)', '1200 × 627 px (LinkedIn)'],
        summaryPrefix: 'Dimensões',
      },
      {
        id: 'copy',
        gapLabel: 'GAP - Forneça o texto dos posts ou confirme se a redação está no escopo',
        question: 'Qual texto (copy) deve aparecer nos posts?',
        section: 'copy',
        kind: 'text',
        placeholder: 'Cole os textos ou escreva "Ainda não tenho copy, aceito sugestões da Allyo"',
        summaryPrefix: 'Direção de copy',
      },
      {
        id: 'references',
        gapLabel: 'GAP - Compartilhe ativos ou referências visuais',
        question: 'Quais links ou referências visuais devemos incluir no briefing?',
        section: 'reference',
        kind: 'text',
        placeholder: 'Cole links de referência ou escreva "Sem referências extras (seguir Brand Kit)"',
        summaryPrefix: 'Referências',
      },
      {
        id: 'tool',
        gapLabel: 'GAP - Confirme a ferramenta de trabalho e entrega do arquivo editável',
        question: 'Em qual ferramenta devemos produzir e entregar os editáveis?',
        section: 'open',
        kind: 'choice',
        options: ['Figma', 'Photoshop (PSD)', 'Illustrator / Canva'],
        summaryPrefix: 'Ferramenta editável',
      },
      {
        id: 'exports',
        gapLabel: 'GAP - Especifique os formatos finais de exportação',
        question: 'Quais formatos finais de exportação você deseja receber?',
        section: 'technical',
        kind: 'choice',
        options: ['PNG em alta + link editável no Figma', 'PNG em alta + arquivos PSD editáveis', 'JPG/PNG prontos para publicar'],
        summaryPrefix: 'Entrega técnica',
      },
      {
        id: 'layout',
        gapLabel: 'GAP - Especifique a direção de layout dos posts',
        question: 'Qual direção de layout os posts devem seguir?',
        section: 'layout',
        kind: 'text',
        placeholder: 'Ex.: Tipográfico minimalista, foto + badge de oferta, ou "Aceito sugestões"',
        summaryPrefix: 'Direção de layout',
      },
    ],
  },
  video: {
    id: 'video',
    label: 'Vídeo / Motion para campanha',
    serviceName: 'Vídeo & Motion',
    defaultDeliverable: 'Vídeo editado / Motion graphics para campanha',
    defaultObjective: 'Capturar atenção nos primeiros 3 segundos e impulsionar conversão.',
    defaultCreativeDirection: 'Ritmo dinâmico, cortes rápidos, legendas legíveis e identidade visual da marca.',
    questions: [
      {
        id: 'channel',
        gapLabel: 'GAP - Confirme os canais onde o vídeo será veiculado',
        question: 'Onde este vídeo será publicado ou impulsionado?',
        section: 'open',
        kind: 'choice',
        options: ['Reels / TikTok (9:16)', 'YouTube / Institucional (16:9)', 'Meta Ads (9:16 + 1:1)'],
        summaryPrefix: 'Canal e proporção',
      },
      {
        id: 'dimensions',
        gapLabel: 'GAP - Especifique a duração desejada do vídeo',
        question: 'Qual a duração estimada do vídeo?',
        section: 'open',
        kind: 'choice',
        options: ['15 a 30 segundos (Anúncio curto)', '30 a 60 segundos (Explicativo)', 'Mais de 60 segundos (Institucional)'],
        summaryPrefix: 'Duração',
      },
      {
        id: 'copy',
        gapLabel: 'GAP - Forneça o roteiro, falas ou CTA final',
        question: 'Você já tem roteiro, falas ou CTA para o vídeo?',
        section: 'copy',
        kind: 'text',
        placeholder: 'Cole o roteiro ou escreva "Quero que a Allyo proponha o roteiro"',
        summaryPrefix: 'Roteiro e copy',
      },
      {
        id: 'references',
        gapLabel: 'GAP - Compartilhe vídeos de referência ou arquivos brutos',
        question: 'Há links de referência, gravações brutas ou trilha sonora?',
        section: 'reference',
        kind: 'text',
        placeholder: 'Cole links do Drive/YouTube ou escreva "Sem referências"',
        summaryPrefix: 'Referências',
      },
      {
        id: 'exports',
        gapLabel: 'GAP - Confirme formatos de exportação e legendas',
        question: 'Como deseja receber os arquivos finais de vídeo?',
        section: 'technical',
        kind: 'choice',
        options: ['MP4 H.264 com legendas embutidas', 'MP4 com e sem legenda (2 versões)', 'MP4 + projeto editável After Effects / Premiere'],
        summaryPrefix: 'Entrega técnica',
      },
    ],
  },
  web: {
    id: 'web',
    label: 'Landing Page / E-mail Marketing',
    serviceName: 'Design Digital',
    defaultDeliverable: 'Layout responsivo completo de página ou e-mail',
    defaultObjective: 'Maximizar taxa de conversão com hierarquia clara e CTA acima da dobra.',
    defaultCreativeDirection: 'Interface moderna, escaneável, responsiva (desktop + mobile) seguindo o Brand Kit.',
    questions: [
      {
        id: 'channel',
        gapLabel: 'GAP - Confirme o objetivo de conversão e plataforma de publicação',
        question: 'Onde a página ou e-mail será publicado?',
        section: 'open',
        kind: 'choice',
        options: ['Landing page (Webflow / Framer / React)', 'E-mail marketing (RD Station / HubSpot / Klaviyo)', 'Banners de site / E-commerce'],
        summaryPrefix: 'Plataforma',
      },
      {
        id: 'copy',
        gapLabel: 'GAP - Forneça a oferta principal e seções obrigatórias',
        question: 'Qual é a oferta principal e quais seções não podem faltar?',
        section: 'copy',
        kind: 'text',
        placeholder: 'Ex.: Hero com formulário, benefícios, prova social, FAQ e CTA...',
        summaryPrefix: 'Estrutura e copy',
      },
      {
        id: 'references',
        gapLabel: 'GAP - Compartilhe URLs de referência ou site atual',
        question: 'Tem algum site de referência ou link atual para analisarmos?',
        section: 'reference',
        kind: 'text',
        placeholder: 'Cole URLs ou escreva "Seguir identidade atual da marca"',
        summaryPrefix: 'Referências',
      },
      {
        id: 'exports',
        gapLabel: 'GAP - Confirme o formato de entrega técnica (Figma ou HTML)',
        question: 'Qual formato técnico de entrega você precisa?',
        section: 'technical',
        kind: 'choice',
        options: ['Layout editável no Figma (Desktop + Mobile)', 'Figma + HTML/CSS responsivo pronto', 'Pacote de imagens + guia de estilos'],
        summaryPrefix: 'Entrega técnica',
      },
    ],
  },
  deck: {
    id: 'deck',
    label: 'Apresentação / E-book / Relatório',
    serviceName: 'Apresentações & Documentos',
    defaultDeliverable: 'Material editorial completo diagramado',
    defaultObjective: 'Comunicar a proposta de valor com clareza executiva e alto impacto visual.',
    defaultCreativeDirection: 'Diagramação limpa, gráficos sob medida e consistência tipográfica da marca.',
    questions: [
      {
        id: 'dimensions',
        gapLabel: 'GAP - Informe a quantidade estimada de slides ou páginas',
        question: 'Quantos slides ou páginas você estima para este material?',
        section: 'open',
        kind: 'choice',
        options: ['Até 10 slides/páginas', '11 a 20 slides/páginas', 'Mais de 20 slides/páginas'],
        summaryPrefix: 'Extensão',
      },
      {
        id: 'copy',
        gapLabel: 'GAP - Forneça o conteúdo base ou tópicos principais',
        question: 'Qual é o público-alvo e o conteúdo base do material?',
        section: 'copy',
        kind: 'text',
        placeholder: 'Ex.: Pitch comercial para decisores B2B — texto já pronto no Docs...',
        summaryPrefix: 'Conteúdo e público',
      },
      {
        id: 'exports',
        gapLabel: 'GAP - Confirme o formato editável de entrega',
        question: 'Em qual formato você precisa apresentar ou editar o arquivo?',
        section: 'technical',
        kind: 'choice',
        options: ['Google Slides / PowerPoint (PPTX) + PDF', 'Figma + PDF interativo', 'PDF pronto para impressão e envio'],
        summaryPrefix: 'Entrega técnica',
      },
      {
        id: 'references',
        gapLabel: 'GAP - Compartilhe apresentação anterior ou referências',
        question: 'Existe algum documento anterior ou referência visual?',
        section: 'reference',
        kind: 'text',
        placeholder: 'Cole links ou escreva "Criar do zero com base no Brand Kit"',
        summaryPrefix: 'Referências',
      },
    ],
  },
  brand: {
    id: 'brand',
    label: 'Branding / Identidade / Impresso',
    serviceName: 'Branding & Impressos',
    defaultDeliverable: 'Peça ou sistema visual de marca',
    defaultObjective: 'Fortalecer o posicionamento e garantir consistência em todos os pontos de contato.',
    defaultCreativeDirection: 'Design autoral, atemporal e tecnicamente pronto para aplicação.',
    questions: [
      {
        id: 'channel',
        gapLabel: 'GAP - Confirme onde a peça será aplicada (digital ou impresso)',
        question: 'Onde este material de marca será aplicado?',
        section: 'open',
        kind: 'choice',
        options: ['Digital + Redes Sociais', 'Impresso / Evento / Papelaria', 'Embalagem / Ponto de venda'],
        summaryPrefix: 'Aplicação',
      },
      {
        id: 'dimensions',
        gapLabel: 'GAP - Especifique medidas físicas, faca ou especificações gráficas',
        question: 'Quais medidas ou especificações técnicas devemos seguir?',
        section: 'open',
        kind: 'text',
        placeholder: 'Ex.: A4 com sangria 3mm, padrão CMYK, ou "Aceito padrão sugerido"',
        summaryPrefix: 'Medidas e especificações',
      },
      {
        id: 'copy',
        gapLabel: 'GAP - Informe textos obrigatórios, contatos ou informações legais',
        question: 'Quais informações obrigatórias precisam constar na peça?',
        section: 'copy',
        kind: 'text',
        placeholder: 'Ex.: Nome, slogan, QR code, site, dados obrigatórios...',
        summaryPrefix: 'Conteúdo obrigatório',
      },
      {
        id: 'exports',
        gapLabel: 'GAP - Confirme os arquivos finais de fechamento',
        question: 'Quais arquivos finais você precisa receber?',
        section: 'technical',
        kind: 'choice',
        options: ['PDF/X-1a pronto para gráfica + vetor (AI/SVG)', 'Kit digital completo (SVG, PNG, Figma)', 'Manual da marca em PDF + editáveis'],
        summaryPrefix: 'Entrega técnica',
      },
    ],
  },
}

export function detectBriefFamily(promptText: string, explicitFamily?: string | null): BriefFamilyId {
  if (explicitFamily && explicitFamily in BRIEF_FAMILY_TEMPLATES) {
    return explicitFamily as BriefFamilyId
  }
  const text = promptText.toLowerCase()
  if (/vídeo|video|motion|reels|tiktok|animação|animacao|gif|youtube/.test(text)) return 'video'
  if (/landing|site|e-mail|email|html|banner|web|página|pagina/.test(text)) return 'web'
  if (/apresentação|apresentacao|pitch|deck|slide|e-book|ebook|catálogo|catalogo|relatório|relatorio/.test(text)) return 'deck'
  if (/logo|marca|identidade|impresso|folder|flyer|cartão|cartao|embalagem|camiseta|brinde/.test(text)) return 'brand'
  return 'social'
}

export function prefillFromPrompt(promptText: string): Record<string, string> {
  const prefilled: Record<string, string> = {}
  const lower = promptText.toLowerCase()
  if (lower.includes('instagram')) prefilled.channel = 'Instagram'
  else if (lower.includes('linkedin')) prefilled.channel = 'LinkedIn'
  else if (lower.includes('tiktok')) prefilled.channel = 'TikTok'
  else if (lower.includes('youtube')) prefilled.channel = 'YouTube'

  const dimMatch = promptText.match(/\b(\d{3,4})\s*[x×]\s*(\d{3,4})\b/i)
  if (dimMatch) prefilled.dimensions = `${dimMatch[1]} × ${dimMatch[2]} px`

  if (lower.includes('figma')) prefilled.tool = 'Figma'
  else if (lower.includes('photoshop') || lower.includes('psd')) prefilled.tool = 'Photoshop (PSD)'

  return prefilled
}
