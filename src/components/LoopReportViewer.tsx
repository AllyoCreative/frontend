import { useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, Check, CheckCircle2, ChevronRight, Copy, Eye, Lightbulb, Share2, Sparkles, Table, X } from 'lucide-react'
import type { LoopReportAttachment } from '../services/api'

export function extractLoopReport(attachments: unknown): LoopReportAttachment | null {
  if (!Array.isArray(attachments)) return null
  const found = attachments.find(
    (item): item is LoopReportAttachment =>
      Boolean(item) && typeof item === 'object' && (item as { kind?: string }).kind === 'loop_report'
  )
  return found ?? null
}

export function LoopReportMessage({
  report,
  onOpen,
  onCopySummary,
}: {
  report: LoopReportAttachment
  onOpen: () => void
  onCopySummary: () => void
}) {
  const isConcepts = report.reportType === 'ad_concepts'

  return (
    <div className="loop-inbox-report">
      <div className="loop-inbox-stamp">{report.scheduledLabel}</div>

      <div className="loop-inbox-steps">
        {report.steps.map((step) => (
          <details key={step.title} className="loop-inbox-step">
            <summary>
              <CheckCircle2 size={15} strokeWidth={1.8} />
              <strong>{step.title}</strong>
              <ChevronRight size={14} className="loop-inbox-step__chev" />
            </summary>
            <p>{step.detail}</p>
          </details>
        ))}
      </div>

      <div className="loop-inbox-prose">
        {report.summaryParagraphs.map((paragraph, idx) => (
          <p key={idx}>{paragraph}</p>
        ))}

        {report.signals.length > 0 && (
          <>
            <h4>{isConcepts ? 'Conceitos gerados (5 de 5):' : 'Sinais identificados'}</h4>
            <ul>
              {report.signals.map((sig, idx) => (
                <li key={idx}>{sig}</li>
              ))}
            </ul>
          </>
        )}

        {report.caveats.length > 0 && (
          <>
            <h4>{isConcepts ? 'Premissas adotadas:' : 'Ressalvas'}</h4>
            <ul>
              {report.caveats.map((cav, idx) => (
                <li key={idx}>{cav}</li>
              ))}
            </ul>
          </>
        )}
      </div>

      <button type="button" className="loop-blue-card" onClick={onOpen}>
        <div className="loop-blue-card__hero">
          <span className="loop-blue-card__eyebrow">{report.card.eyebrow}</span>
          <h3>{report.card.headline}</h3>
          <div className="loop-blue-card__bottom">
            <p>{report.card.subtitle}</p>
            {isConcepts && report.conceptsData?.concepts && (
              <div className="loop-blue-card__sketches" aria-hidden="true">
                {report.conceptsData.concepts.slice(0, 3).map((c) => (
                  <span key={c.code} style={{ background: c.accent }}>
                    <b>{c.hook.slice(0, 26)}</b>
                    <em>{c.cta}</em>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="loop-blue-card__footer">
          <span className={`loop-blue-card__icon${isConcepts ? ' is-concepts' : ''}`}>
            {isConcepts ? <Lightbulb size={15} /> : <Eye size={15} />}
          </span>
          <span>
            <strong>{report.card.headline}</strong>
            <small>{report.card.categoryLabel}</small>
          </span>
        </div>
      </button>

      <div className="loop-inbox-actions">
        <button type="button" className="ui-icon" aria-label="Copiar resumo" onClick={onCopySummary}>
          <Copy size={14} />
        </button>
      </div>
    </div>
  )
}

export function LoopReportFullscreen({
  report,
  threadTitle,
  onClose,
  onShare,
  onCreateProject,
}: {
  report: LoopReportAttachment
  threadTitle: string
  onClose: () => void
  onShare: () => void
  onCreateProject: (conceptTitle: string, promptText: string) => void
}) {
  const isConcepts = report.reportType === 'ad_concepts'
  const [modeFilter, setModeFilter] = useState<'all' | 'Escalar' | 'Explorar'>('all')
  const [copiedSheet, setCopiedSheet] = useState(false)
  const [overHero, setOverHero] = useState(true)

  const handleCopyAsSheet = () => {
    const concepts = report.conceptsData?.concepts || []
    if (!concepts.length) return
    const header = ['Código', 'Modo', 'Conceito', 'Formato', 'Hook', 'Texto de apoio', 'CTA', 'Oferta'].join('\t')
    const rows = concepts.map((c) =>
      [c.code, c.mode, c.title, c.format, c.hook, c.body, c.cta, c.offer]
        .map((v) => String(v || '').replace(/\t|\n/g, ' '))
        .join('\t'),
    )
    void navigator.clipboard?.writeText([header, ...rows].join('\n'))
    setCopiedSheet(true)
    setTimeout(() => setCopiedSheet(false), 2200)
  }

  return createPortal(
    <div className="loop-viewer-overlay" role="dialog" aria-modal="true" aria-label={report.card.headline}>
      <header className={`loop-viewer-bar${overHero ? ' is-over-hero' : ''}`}>
        <div className="loop-viewer-crumb">
          <span>Loops</span>
          <span aria-hidden="true">›</span>
          <span>{threadTitle}</span>
          <span aria-hidden="true">›</span>
          <strong>{report.card.headline}</strong>
        </div>
        <div className="ui-tools">
          <span className="loop-viewer-ai-pill">
            <Sparkles size={12} /> IA
          </span>
          <button type="button" className="loop-viewer-share" onClick={onShare}>
            <Share2 size={13} /> Compartilhar
          </button>
          <button type="button" className="loop-viewer-close" aria-label="Fechar relatório" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
      </header>

      <div
        className="loop-viewer-scroll"
        onScroll={(e) => {
          setOverHero(e.currentTarget.scrollTop < 420)
        }}
      >
        <section className="loop-viewer-hero">
          <div className="loop-viewer-container">
            <span className="loop-blue-card__eyebrow">{report.card.eyebrow}</span>
            <h1>{report.card.headline}</h1>
            <div className="loop-viewer-hero-foot">
              <p>{report.card.subtitle}</p>
              {isConcepts && report.conceptsData?.concepts && report.conceptsData.concepts.length > 0 && (
                <div className="loop-viewer-hero-fan" aria-hidden="true">
                  {report.conceptsData.concepts.slice(0, 3).map((c, idx) => (
                    <div
                      key={c.code}
                      className={`loop-viewer-fan-card is-pos-${idx}`}
                      style={{ background: idx === 0 ? '#9ca3af' : idx === 1 ? '#1e2024' : '#26292e' }}
                    >
                      <small>{report.brandName}</small>
                      <strong>{c.hook}</strong>
                      <span>{c.body.slice(0, 62)}</span>
                      <em>{c.cta}</em>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        <div className="loop-viewer-body loop-viewer-container">
          {!isConcepts && report.marketData && (
            <>
              <section className="loop-viewer-sec">
                <p className="loop-viewer-lead">{report.marketData.pushingNowBody}</p>
                <h2>{report.marketData.pushingNowTitle}</h2>
                <p><strong>Para {report.brandName}:</strong> {report.marketData.forBrandNote}</p>
                <small className="loop-viewer-delta">{report.marketData.deltaLabel}</small>

                {report.marketData.featuredAds && report.marketData.featuredAds.length > 0 && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                      gap: 18,
                      marginTop: 22,
                    }}
                  >
                    {report.marketData.featuredAds.slice(0, 4).map((ad) => (
                      <a
                        key={ad.id}
                        href={ad.metaAdUrl || undefined}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          borderRadius: 14,
                          border: '1px solid #e6e8e6',
                          background: '#ffffff',
                          overflow: 'hidden',
                          textDecoration: 'none',
                          color: 'inherit',
                        }}
                      >
                        <div style={{ aspectRatio: '1 / 1', background: '#f5f6f4', overflow: 'hidden', position: 'relative' }}>
                          {ad.mediaUrl ? (
                            <img
                              src={ad.mediaUrl}
                              alt={ad.headline}
                              loading="lazy"
                              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                            />
                          ) : ad.videoUrl ? (
                            <video
                              src={ad.videoUrl}
                              muted
                              playsInline
                              controls
                              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                            />
                          ) : null}
                        </div>
                        <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 12 }}>
                            <strong style={{ color: '#1b1d1f' }}>{ad.brandName}</strong>
                            <span style={{ color: '#6b7280' }}>
                              {ad.daysActive}d · {ad.status} · {ad.format}
                            </span>
                          </div>
                          <span style={{ fontSize: 12.5, color: '#4b5563', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                            {ad.headline}
                          </span>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </section>

              <section className="loop-viewer-sec">
                <h2>Vídeo vs. Estático</h2>
                <p>{report.marketData.videoVsStaticSummary}</p>
                <div className="loop-viewer-split">
                  <div className="loop-viewer-table-wrap">
                    <table className="loop-viewer-table">
                      <thead>
                        <tr>
                          <th>Marca</th>
                          <th>Vídeo</th>
                          <th>Estático</th>
                          <th>Carrossel</th>
                          <th>Anúncios lidos</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td><strong>Média concorrentes</strong></td>
                          <td>{report.marketData.avgVideoPct}%</td>
                          <td>{report.marketData.avgStaticPct}%</td>
                          <td>{report.marketData.avgCarouselPct}%</td>
                          <td>—</td>
                        </tr>
                        {report.marketData.competitors.map((c) => (
                          <tr key={c.brand}>
                            <td>{c.brand}</td>
                            <td>{c.videoPct}%</td>
                            <td>{c.staticPct}%</td>
                            <td>{c.carouselPct}%</td>
                            <td>{c.activeAds}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="loop-viewer-kpis">
                    <div>
                      <small>Estático, concorrentes</small>
                      <strong>{report.marketData.avgStaticPct}%</strong>
                    </div>
                    <div>
                      <small>Vídeo, concorrentes</small>
                      <strong>{report.marketData.avgVideoPct}%</strong>
                    </div>
                    <div>
                      <small>Carrossel, concorrentes</small>
                      <strong>{report.marketData.avgCarouselPct}%</strong>
                    </div>
                  </div>
                </div>
              </section>

              <section className="loop-viewer-sec">
                <h2>Formatos visuais em tendência</h2>
                <div className="loop-viewer-table-wrap">
                  <table className="loop-viewer-table">
                    <thead>
                      <tr>
                        <th>Formato</th>
                        <th>Participação (30d)</th>
                        <th>Tendência</th>
                        <th>Ação sugerida</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.marketData.formatTrends.map((row) => (
                        <tr key={row.group}>
                          <td>{row.group}</td>
                          <td>{row.share}</td>
                          <td>{row.trend}</td>
                          <td><span className="ui-badge">{row.move}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="loop-viewer-sec">
                <h2>Ofertas e posicionamento</h2>
                <p>{report.marketData.offersSummary}</p>
              </section>

              <section className="loop-viewer-sec">
                <h2>Os concorrentes e o que anunciam</h2>
                <div className="loop-viewer-table-wrap">
                  <table className="loop-viewer-table">
                    <thead>
                      <tr>
                        <th>Marca</th>
                        <th>O que oferece</th>
                        <th>O que anuncia</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.marketData.competitors.map((c) => (
                        <tr key={c.brand}>
                          <td><strong>{c.brand}</strong></td>
                          <td>{c.sells}</td>
                          <td>{c.runs}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="loop-viewer-sec loop-viewer-notes">
                <h3>Notas metodológicas</h3>
                <div className="loop-viewer-notes-grid">
                  {report.marketData.notes.map((n) => (
                    <div key={n.title}>
                      <strong>{n.title}</strong>
                      <p>{n.body}</p>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {isConcepts && report.conceptsData && (() => {
            const allConcepts = report.conceptsData.concepts
            const scaleCount = allConcepts.filter((c) => c.mode === 'Escalar').length
            const exploreCount = allConcepts.filter((c) => c.mode === 'Explorar').length
            const visibleConcepts = modeFilter === 'all'
              ? allConcepts
              : allConcepts.filter((c) => c.mode === modeFilter)

            return (
              <>
                <section className="loop-viewer-sec">
                  <p className="loop-viewer-lead">{report.conceptsData.intro}</p>
                  {report.conceptsData.assumptions?.length > 0 && (
                    <p style={{ fontSize: 13.5, color: '#6b7280' }}>
                      {report.conceptsData.assumptions.join(' · ')}
                    </p>
                  )}
                </section>

                <div className="loop-editorial-concepts">
                  {allConcepts.map((concept) => (
                    <article key={concept.code} id={`concept-${concept.code}`} className="loop-editorial-card">
                      <div className="loop-editorial-card__head">
                        <div className="loop-editorial-card__title-group">
                          <span className="loop-editorial-code">{concept.code}</span>
                          <span className={`ui-badge ${concept.mode === 'Escalar' ? 'ui-badge--green' : 'ui-badge--blue'}`}>
                            {concept.mode}
                          </span>
                          <span className="loop-editorial-format">{concept.format}</span>
                        </div>
                        <button
                          type="button"
                          className="loop-editorial-cta-btn"
                          onClick={() =>
                            onCreateProject(
                              `${concept.code} — ${concept.title}`,
                              `Produzir criativo baseado no conceito ${concept.code} (${concept.format}): Headline "${concept.hook}", Apoio "${concept.body}", CTA "${concept.cta}".`,
                            )
                          }
                        >
                          Transformar em projeto <ArrowRight size={13} />
                        </button>
                      </div>

                      <h2 className="loop-editorial-card__heading">{concept.title}</h2>

                      <div className="loop-editorial-card__body">
                        <div className="loop-editorial-sketch" style={{ background: concept.accent }}>
                          <span className="loop-editorial-sketch__brand">{report.brandName}</span>
                          <h3>{concept.hook}</h3>
                          <p>{concept.body}</p>
                          <span className="loop-editorial-sketch__cta">{concept.cta}</span>
                        </div>

                        <div className="loop-editorial-specs">
                          <h4>Como é construído</h4>
                          <dl>
                            <div>
                              <dt>Gancho (Hook)</dt>
                              <dd>{concept.hook}</dd>
                            </div>
                            <div>
                              <dt>Mensagem principal</dt>
                              <dd>{concept.body}</dd>
                            </div>
                            <div>
                              <dt>Formato</dt>
                              <dd>{concept.format}</dd>
                            </div>
                            <div>
                              <dt>Oferta</dt>
                              <dd>{concept.offer}</dd>
                            </div>
                            <div>
                              <dt>Botão (CTA)</dt>
                              <dd>{concept.cta}</dd>
                            </div>
                          </dl>
                        </div>
                      </div>

                      <details className="loop-editorial-drawer">
                        <summary>Copy pronta para publicar</summary>
                        <div className="loop-editorial-drawer__content">
                          <p><strong>Texto na imagem:</strong> {concept.hook}</p>
                          <p><strong>Apoio:</strong> {concept.body}</p>
                          <p><strong>Legenda do post:</strong> {concept.hook} {concept.body}</p>
                          <p><strong>Botão:</strong> {concept.cta}</p>
                        </div>
                      </details>
                    </article>
                  ))}
                </div>

                <section className="loop-matrix-card">
                  <div className="loop-matrix-card__head">
                    <div>
                      <h3>Matriz Scale &amp; Explore</h3>
                      <p>
                        Uma linha por conceito. Conceitos <strong>Escalar</strong> evoluem anúncios vencedores da marca;
                        conceitos <strong>Explorar</strong> testam novos ângulos com base nos formatos que mais crescem na categoria.
                      </p>
                    </div>
                  </div>
                  <div className="loop-matrix-card__toolbar">
                    <div className="loop-matrix-pills">
                      {(['all', 'Escalar', 'Explorar'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          className={`loop-matrix-pill${modeFilter === m ? ' is-active' : ''}`}
                          onClick={() => setModeFilter(m)}
                        >
                          {m === 'all' ? `Todos ${allConcepts.length}` : m === 'Escalar' ? `Escalar ${scaleCount}` : `Explorar ${exploreCount}`}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="loop-matrix-copy-btn"
                      onClick={handleCopyAsSheet}
                    >
                      {copiedSheet ? <><Check size={13} /> Copiado!</> : <><Table size={13} /> Copiar como planilha</>}
                    </button>
                  </div>
                  <div className="loop-viewer-table-wrap">
                    <table className="loop-viewer-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Modo</th>
                          <th>Conceito</th>
                          <th>Formato</th>
                          <th>Hook</th>
                          <th>Oferta</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleConcepts.map((c) => (
                          <tr key={c.code}>
                            <td><strong>{c.code}</strong></td>
                            <td>{c.mode}</td>
                            <td>{c.title}</td>
                            <td>{c.format}</td>
                            <td>{c.hook}</td>
                            <td>{c.offer}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )
          })()}
        </div>
      </div>
    </div>,
    document.body
  )
}
