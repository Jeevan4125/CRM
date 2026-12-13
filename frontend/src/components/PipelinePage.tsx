import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BriefcaseBusiness, GripVertical } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { fetchModulePage, fetchPipeline, updateDealStage } from '../lib/crmApi';
import { useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog';
import './PipelinePage.css';

const stages = ['NEW', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'];

type Deal = Record<string, any>;

export function PipelinePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const scrollRef = useRef<HTMLDivElement>(null);
  const touchDragRef = useRef<{ id: string; sourceStage: string } | null>(null);
  const [pendingMove, setPendingMove] = useState<{ id: string; stage: string } | null>(null);
  const [touchDragId, setTouchDragId] = useState<string | null>(null);
  const [touchDropStage, setTouchDropStage] = useState<string | null>(null);
  const pipeline = useQuery({ queryKey: ['pipeline'], queryFn: fetchPipeline, refetchInterval: 5000, refetchOnWindowFocus: true });
  const deals = useQuery({ queryKey: ['module', 'deals', 'pipeline'], queryFn: () => fetchModulePage('deals', 0, 100), refetchInterval: 5000, refetchOnWindowFocus: true });
  const move = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) => updateDealStage(id, stage),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pipeline'] });
      queryClient.invalidateQueries({ queryKey: ['module', 'deals'] });
    },
  });
  const records = deals.data?.data ?? [];
  const otherDeals = records.filter((deal) => !stages.includes(String(deal.stage ?? '').toUpperCase()));
  const insights = pipeline.data?.insights;
  const closedDeals = Number(insights?.wonDeals ?? 0) + Number(insights?.lostDeals ?? 0);
  const formatCurrency = (value: number) => `₹${Number(value ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

  useEffect(() => {
    scrollRef.current?.scrollTo({ left: 0, behavior: 'auto' });
  }, []);

  function dropDeal(event: React.DragEvent, stage: string) {
    event.preventDefault();
    const id = event.dataTransfer.getData('dealId');
    if (!id) return;
    moveDealToStage(id, stage);
  }

  function moveDealToStage(id: string, stage: string) {
    if (stage === 'WON' || stage === 'LOST') {
      setPendingMove({ id, stage });
      return;
    }
    move.mutate({ id, stage });
  }

  function startTouchDrag(event: React.PointerEvent<HTMLButtonElement>, id: string, sourceStage: string) {
    if (event.pointerType === 'mouse') return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    touchDragRef.current = { id, sourceStage };
    setTouchDragId(id);
    setTouchDropStage(sourceStage);
  }

  function updateTouchDropTarget(event: React.PointerEvent<HTMLDivElement>) {
    if (!touchDragRef.current) return;
    event.preventDefault();
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-pipeline-stage]');
    setTouchDropStage(target?.dataset.pipelineStage ?? null);
    if (event.clientY < 96) window.scrollBy({ top: -14, behavior: 'auto' });
    else if (event.clientY > window.innerHeight - 96) window.scrollBy({ top: 14, behavior: 'auto' });
  }

  function finishTouchDrag(event: React.PointerEvent<HTMLDivElement>) {
    const drag = touchDragRef.current;
    if (!drag) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-pipeline-stage]');
    const destination = target?.dataset.pipelineStage;
    touchDragRef.current = null;
    setTouchDragId(null);
    setTouchDropStage(null);
    if (destination && destination !== drag.sourceStage) moveDealToStage(drag.id, destination);
  }

  function cancelTouchDrag() {
    touchDragRef.current = null;
    setTouchDragId(null);
    setTouchDropStage(null);
  }

  function dealCard(deal: Deal) {
    const id = String(deal.id);
    const sourceStage = String(deal.stage ?? '').toUpperCase();
    return <article key={id} draggable onDragStart={(event) => event.dataTransfer.setData('dealId', id)} className={`pipeline-deal-card cursor-grab rounded-lg border border-slate-200 bg-white p-3 ${touchDragId === id ? 'is-touch-dragging' : ''}`}>
      <button type="button" className="pipeline-deal-open text-left" onClick={() => navigate(`/crm/deals/${deal.id}`)}>
        <BriefcaseBusiness size={16} />
        <strong className="mt-2 block">{String(deal.name ?? 'Deal')}</strong>
        <span className="text-sm text-slate-500">{String(deal.amount ?? '0')} · {String(deal.probability ?? '--')}%</span>
      </button>
      <button
        type="button"
        className="pipeline-touch-drag-handle"
        aria-label={`Drag ${String(deal.name ?? 'deal')} to another stage`}
        title="Drag to move deal"
        onPointerDown={(event) => startTouchDrag(event, id, sourceStage)}
      >
        <GripVertical size={18} />
      </button>
    </article>;
  }

  if (pipeline.isLoading || deals.isLoading) return <div className="p-6 text-sm text-slate-500">Loading pipeline...</div>;
  if (pipeline.error || deals.error) return <div className="p-6 form-error">Unable to load pipeline.</div>;

  return <div className="pipeline-page space-y-5 p-6">
    <div className="pipeline-page-header flex items-center justify-between"><div><p className="form-eyebrow">CRM / Pipeline</p><h1 className="text-3xl font-semibold">Sales Pipeline</h1></div><div className="pipeline-active-value text-sm text-slate-500">Active value: {Number(pipeline.data?.activeValue ?? 0).toLocaleString()}</div></div>
    <section className="pipeline-insights-grid" aria-label="Pipeline insights">
      {[
        ['Open pipeline', formatCurrency(Number(insights?.openPipelineValue ?? 0)), `${Number(insights?.openDeals ?? 0)} open deals`],
        ['Weighted forecast', formatCurrency(Number(insights?.weightedForecast ?? 0)), 'Based on deal probability'],
        ['Win rate', `${Number(insights?.winRate ?? 0).toFixed(1)}%`, `${Number(insights?.wonDeals ?? 0)} won of ${closedDeals} closed`],
        ['Overdue deals', String(insights?.overdueDeals ?? 0), 'Past expected close date'],
        [`Stalled ${Number(insights?.stalledAfterDays ?? 7)}+ days`, String(insights?.stalledDeals ?? 0), 'No recent deal updates'],
      ].map(([label, value, detail]) => (
        <article className="pipeline-insight-card" key={label}>
          <span>{label}</span>
          <strong>{value}</strong>
          <small>{detail}</small>
        </article>
      ))}
    </section>
    <div
      ref={scrollRef}
      className="pipeline-scroll overflow-x-auto pb-4"
      onPointerMove={updateTouchDropTarget}
      onPointerUp={finishTouchDrag}
      onPointerCancel={cancelTouchDrag}
    >
      <div className="pipeline-board grid min-w-[1080px] grid-cols-6 gap-4">
        {stages.map((stage) => {
          const summary = pipeline.data?.stages.find((item) => item.stage.toUpperCase() === stage);
          const stageDeals = records.filter((deal) => String(deal.stage ?? '').toUpperCase() === stage);
          return <div key={stage} data-pipeline-stage={stage} className={`pipeline-stage min-w-0 ${touchDropStage === stage ? 'is-touch-drop-target' : ''}`}><header className="pipeline-stage-header-card rounded-xl border border-slate-200 bg-white p-3"><h2 className="font-semibold">{stage}</h2><p className="text-xs text-slate-500">{summary?.count ?? stageDeals.length} deals · {Number(summary?.amount ?? 0).toLocaleString()}</p></header><div className="pipeline-stage-lane mt-3 min-h-36 space-y-3 rounded-xl border border-dashed border-slate-300 p-3" onDragOver={(event) => event.preventDefault()} onDrop={(event) => dropDeal(event, stage)}>{stageDeals.length ? stageDeals.map(dealCard) : <p className="pipeline-stage-empty py-4 text-sm text-slate-500">No deals</p>}</div></div>;
        })}
      </div>
      {otherDeals.length > 0 && <section className="pipeline-other-deals mt-5"><h2 className="mb-3 text-lg font-semibold">Other stage deals</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{otherDeals.map((deal) => <div key={String(deal.id)}><div className="mb-1 text-xs uppercase tracking-wide text-slate-500">{String(deal.stage ?? 'Not provided')}</div>{dealCard(deal)}</div>)}</div></section>}
    </div>{pendingMove && <ConfirmDialog title={`Mark deal as ${pendingMove.stage === 'WON' ? 'won' : 'lost'}?`} message="This stage change will be saved to the CRM and update pipeline metrics." confirmLabel="Update stage" pending={move.isPending} onCancel={() => setPendingMove(null)} onConfirm={() => { move.mutate(pendingMove); setPendingMove(null); }} />}
  </div>;
}
