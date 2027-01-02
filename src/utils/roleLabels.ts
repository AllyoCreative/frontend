const ROLE_LABEL_MAP: Record<string, string> = {
  CREATIVE_LEAD: 'Líder Criativo',
  ART_DIRECTOR: 'Diretor de Arte',
  GRAPHIC_DESIGNER: 'Designer Gráfico',
  COPYWRITER: 'Copywriter',
  MOTION_DESIGNER: 'Motion Designer',
  VIDEO_MAKER: 'Editor de Vídeo',
  WEB_DEVELOPER: 'Web Developer',
  VOICEOVER: 'Locução',
  CREATIVE_ACCOUNT_MANAGER: 'Account Manager (CAM)',
  CREATIVE_QUALITY_SPECIALIST: 'Especialista de Qualidade (CQS)',
  CREATIVE_ACCOUNT_SUPPORT: 'Suporte de Conta (CAS)',
  CUSTOMER_SUPPORT: 'Suporte ao Cliente',
  SQUAD_LEADER: 'Squad Leader',
  CREATIVE_EXCELLENCE_SR_MANAGER: 'Gestão Criativa',
  ADMIN_ATENDIMENTO: 'Administrador',
  ADMIN_CRIATIVO: 'Administrador Criativo',
  ADMIN: 'Administrador',
  OWNER: 'Administrador',
  SUPER_ADMIN: 'Administrador',
  OPERATOR: 'Especialista Criativo',
  CRIATIVO: 'Especialista Criativo',
  CRIATIVO_SMB: 'Especialista Criativo',
  ATENDIMENTO: 'Atendimento',
  CLIENT: 'Cliente',
  CLIENTE: 'Cliente',
}

const RAW_ENUM_PATTERN = /^[A-Z][A-Z0-9_]{2,}$/

export function formatRoleLabel(jobTitle?: string | null, role?: string | null, fallback = 'Equipe Allyo'): string {
  const cleanJobTitle = String(jobTitle || '').trim()
  if (cleanJobTitle) {
    const mapped = ROLE_LABEL_MAP[cleanJobTitle.toUpperCase()]
    if (mapped) return mapped
    if (!RAW_ENUM_PATTERN.test(cleanJobTitle)) return cleanJobTitle
  }

  const cleanRole = String(role || '').trim()
  if (cleanRole) {
    const mapped = ROLE_LABEL_MAP[cleanRole.toUpperCase()]
    if (mapped) return mapped
    if (!RAW_ENUM_PATTERN.test(cleanRole)) return cleanRole
  }

  return fallback
}
