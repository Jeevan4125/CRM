import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { History, MessageSquare, Send, Trash2 } from 'lucide-react';
import { createComment, deleteComment, fetchAudit, fetchComments } from '../lib/crmApi';

export function CollaborationPanel({ entityType, entityId }: { entityType: string; entityId: string }) {
  const queryClient = useQueryClient();
  const [body, setBody] = useState('');
  const [tab, setTab] = useState<'comments' | 'history'>('comments');
  const comments = useQuery({
    queryKey: ['record-comments', entityType, entityId],
    queryFn: () => fetchComments(entityType, entityId),
  });
  const audit = useQuery({
    queryKey: ['record-audit', entityType, entityId],
    queryFn: () => fetchAudit(entityType, entityId),
    enabled: tab === 'history',
  });
  const create = useMutation({
    mutationFn: () => createComment({ entityType, entityId, body }),
    onSuccess: () => {
      setBody('');
      queryClient.invalidateQueries({ queryKey: ['record-comments', entityType, entityId] });
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteComment(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['record-comments', entityType, entityId] }),
  });

  return <section className="form-card p-6">
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="form-eyebrow">Team workspace</p>
        <h2 className="text-xl font-semibold">Collaboration</h2>
      </div>
      <div className="flex gap-2">
        <button type="button" className={`button-secondary ${tab === 'comments' ? 'bg-brand-50' : ''}`} onClick={() => setTab('comments')}><MessageSquare size={15} /> Comments</button>
        <button type="button" className={`button-secondary ${tab === 'history' ? 'bg-brand-50' : ''}`} onClick={() => setTab('history')}><History size={15} /> History</button>
      </div>
    </div>
    {tab === 'comments' ? <>
      <div className="mt-5 space-y-3">
        {comments.data?.map((comment) => <article key={comment.id} className="rounded-xl border border-slate-200 p-4">
          <div className="flex items-start justify-between gap-3"><div><b className="text-sm">{comment.authorEmail}</b><p className="mt-1 text-sm text-slate-700">{comment.body}</p><small className="mt-2 block text-xs text-slate-400">{new Date(comment.createdAt).toLocaleString()}</small></div><button type="button" title="Delete comment" onClick={() => remove.mutate(comment.id)}><Trash2 size={15} /></button></div>
        </article>)}
        {!comments.data?.length && <p className="text-sm text-slate-500">No comments yet. Mention a teammate with @email.</p>}
      </div>
      <div className="mt-4 flex gap-2">
        <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={3} className="w-full rounded-xl border border-slate-200 p-3 text-sm" placeholder="Add a comment or mention @teammate@example.com" />
        <button type="button" className="button-primary self-end" disabled={!body.trim() || create.isPending} onClick={() => create.mutate()}><Send size={15} /> Post</button>
      </div>
    </> : <div className="mt-5 space-y-3">
      {audit.data?.map((item) => <div key={item.id} className="rounded-xl border border-slate-200 p-4"><div className="flex items-center justify-between"><b className="text-sm">{item.action}</b><small className="text-xs text-slate-400">{new Date(item.createdAt).toLocaleString()}</small></div><p className="mt-1 text-xs text-slate-500">{item.actorEmail}</p></div>)}
      {!audit.data?.length && <p className="text-sm text-slate-500">No audit history for this record.</p>}
    </div>}
  </section>;
}
