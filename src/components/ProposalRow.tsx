import { Calendar, ExternalLink, MapPin, Tag } from 'lucide-react';
import type { Proposta } from '../types/radar';
import { CATEGORY_META, formatDateShort } from '../utils/format';

interface ProposalRowProps {
  proposta: Proposta;
  onNavigate: (path: string) => void;
  onSelectPlace?: (place: string) => void;
  onSelectTheme?: (themeId: string) => void;
}

export function ProposalRow({
  proposta,
  onNavigate,
  onSelectPlace,
  onSelectTheme,
}: ProposalRowProps) {
  const cat = CATEGORY_META[proposta.categoria];
  const isOfficialJustification = proposta.justificativaOrigem === 'oficial';
  const showSeparateJustification =
    Boolean(proposta.justificativa) &&
    proposta.justificativa.trim().toLowerCase() !== proposta.ementa.trim().toLowerCase();

  return (
    <li className="proposal-row">
      <div className="proposal-row__meta">
        <span className={`tag ${cat.pillClass}`}>{cat.label}</span>
        <span className="proposal-row__num">{proposta.numero}</span>
        <span className="proposal-row__date">
          <Calendar size={13} aria-hidden="true" />
          {formatDateShort(proposta.data, proposta.ano, proposta.dataExata)}
        </span>
        {proposta.situacao && <span className="tag tag--out">{proposta.situacao}</span>}
      </div>

      <p className="proposal-row__ementa">{proposta.ementa}</p>

      {proposta.justificativa && (
        <div
          className={`justificativa-box${isOfficialJustification ? ' justificativa-box--oficial' : ''}`}
        >
          <span className="justificativa-box__label">
            {isOfficialJustification
              ? 'Justificativa registrada na fonte oficial'
              : 'Justificativa / Entendimento do pedido'}
          </span>
          {showSeparateJustification
            ? proposta.justificativa
            : 'Texto completo da justificativa já exibido acima conforme registrado pela Câmara.'}
        </div>
      )}

      {proposta.temas && proposta.temas.length > 0 && (
        <div className="proposal-row__themes" aria-label="Temas da proposta">
          {proposta.temas.map((tema) =>
            onSelectTheme ? (
              <button
                key={tema.id}
                type="button"
                className="chip"
                onClick={() => onSelectTheme(tema.id)}
              >
                <Tag size={11} aria-hidden="true" />
                {tema.label}
              </button>
            ) : (
              <span key={tema.id} className="tag">
                <Tag size={11} aria-hidden="true" />
                {tema.label}
              </span>
            )
          )}
        </div>
      )}

      <div className="proposal-row__footer">
        <div className="proposal-row__authors">
          <span>Autoria:</span>
          {proposta.autoresSlugs.length > 0 ? (
            proposta.autoresSlugs.map((slug, idx) => (
              <a
                key={slug}
                href={`/vereadores/${slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`/vereadores/${slug}`);
                }}
              >
                {proposta.autoresNomes[idx] || slug}
              </a>
            ))
          ) : (
            <strong>{proposta.autoresNomes.join(', ')}</strong>
          )}
        </div>

        <div className="proposal-row__places">
          {proposta.lugares.slice(0, 4).map((lugar) =>
            onSelectPlace ? (
              <button
                key={lugar}
                type="button"
                className="chip"
                onClick={() => onSelectPlace(lugar)}
              >
                <MapPin size={12} aria-hidden="true" />
                {lugar}
              </button>
            ) : (
              <span key={lugar} className="tag tag--out">
                <MapPin size={12} aria-hidden="true" />
                {lugar}
              </span>
            )
          )}
          <a
            href={proposta.linkOficial}
            target="_blank"
            rel="noreferrer"
            title="Abrir documento oficial em PDF"
          >
            Ver PDF oficial <ExternalLink size={12} aria-hidden="true" />
          </a>
        </div>
      </div>
    </li>
  );
}
