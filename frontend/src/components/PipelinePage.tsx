import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BriefcaseBusiness } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { fetchModulePage, fetchPipeline, updateDealStage } from '../lib/crmApi';
import { useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog';

const stages = ['NEW', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'];

type Deal = Record<string, any>;

export function PipelinePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [pendingMove, setPendingMove] = useState<{ id: string; stage: string } | null>(null);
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

  useEffect(() => {
    scrollRef.current?.scrollTo({ left: 0, behavior: 'auto' });
  }, []);

  function dropDeal(event: React.DragEvent, stage: string) {
    event.preventDefault();
    const id = event.dataTransfer.getData('dealId');
    if (!id) return;
    if (stage === 'WON' || stage === 'LOST') {
      setPendingMove({ id, stage });
      return;
    }
    move.mutate({ id, stage });
  }

  function dealCard(deal: Deal) {
    return <article key={String(deal.id)} draggable onDragStart={(event) => event.dataTransfer.setData('dealId', String(deal.id))} className="cursor-grab rounded-lg border border-slate-200 bg-white p-3">
      <button type="button" className="text-left" onClick={() => navigate(`/crm/deals/${deal.id}`)}>
        <BriefcaseBusiness size={16} />
        <strong className="mt-2 block">{String(deal.name ?? 'Deal')}</strong>
        <span className="text-sm text-slate-500">{String(deal.amount ?? '0')} · {String(deal.probability ?? '--')}%</span>
      </button>
    </article>;
  }

  if (pipeline.isLoading || deals.isLoading) return <div className="p-6 text-sm text-slate-500">Loading pipeline...</div>;
  if (pipeline.error || deals.error) return <div className="p-6 form-error">Unable to load pipeline.</div>;

  return <div className="space-y-5 p-6">
    <div className="flex items-center justify-between"><div><p className="form-eyebrow">CRM / Pipeline</p><h1 className="text-3xl font-semibold">Sales Pipeline</h1></div><div className="text-sm text-slate-500">Active value: {Number(pipeline.data?.activeValue ?? 0).toLocaleString()}</div></div>
    <div ref={scrollRef} className="pipeline-scroll overflow-x-auto pb-4">
      <div className="grid min-w-[1080px] grid-cols-6 gap-4">
        {stages.map((stage) => {
          const summary = pipeline.data?.stages.find((item) => item.stage.toUpperCase() === stage);
          const stageDeals = records.filter((deal) => String(deal.stage ?? '').toUpperCase() === stage);
          return <div key={stage} className="min-w-0"><header className="rounded-xl border border-slate-200 bg-white p-3"><h2 className="font-semibold">{stage}</h2><p className="text-xs text-slate-500">{summary?.count ?? stageDeals.length} deals · {Number(summary?.amount ?? 0).toLocaleString()}</p></header><div className="mt-3 min-h-36 space-y-3 rounded-xl border border-dashed border-slate-300 p-3" onDragOver={(event) => event.preventDefault()} onDrop={(event) => dropDeal(event, stage)}>{stageDeals.length ? stageDeals.map(dealCard) : <p className="py-4 text-sm text-slate-500">No deals</p>}</div></div>;
        })}
      </div>
      {otherDeals.length > 0 && <section className="mt-5"><h2 className="mb-3 text-lg font-semibold">Other stage deals</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{otherDeals.map((deal) => <div key={String(deal.id)}><div className="mb-1 text-xs uppercase tracking-wide text-slate-500">{String(deal.stage ?? 'Not provided')}</div>{dealCard(deal)}</div>)}</div></section>}
    </div>{pendingMove && <ConfirmDialog title={`Mark deal as ${pendingMove.stage === 'WON' ? 'won' : 'lost'}?`} message="This stage change will be saved to the CRM and update pipeline metrics." confirmLabel="Update stage" pending={move.isPending} onCancel={() => setPendingMove(null)} onConfirm={() => { move.mutate(pendingMove); setPendingMove(null); }} />}
  </div>;
}
