import { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownToLine, CheckCircle2, Eye, FileSpreadsheet, FolderUp, Loader2, RefreshCcw, Trash2, UploadCloud } from 'lucide-react';
import * as XLSX from 'xlsx';
import { createImportJob, deleteImportJob, downloadImportTemplate, fetchImportJob, fetchImportJobs, fetchImportModules } from '../lib/crmApi';

type ImportModule = {
  value: string;
  label: string;
  description: string;
  requiredFields: string[];
};

type ImportRow = Record<string, string | number | boolean | null>;

export function ImportCenterPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const queryClient = useQueryClient();
  const [selectedModule, setSelectedModule] = useState('contacts');
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [deleteJobId, setDeleteJobId] = useState<string | null>(null);

  const modulesQuery = useQuery({ queryKey: ['import-modules'], queryFn: fetchImportModules });
  const jobsQuery = useQuery({ queryKey: ['import-jobs'], queryFn: fetchImportJobs });
  const selectedJobFromList = selectedJobId ? jobsQuery.data?.find((job) => job.id === selectedJobId) ?? null : null;
  const selectedJobQuery = useQuery({
    queryKey: ['import-job', selectedJobId],
    queryFn: () => fetchImportJob(selectedJobId!),
    enabled: Boolean(selectedJobId) && !jobsQuery.isLoading && !selectedJobFromList,
    retry: false,
  });

  const selectedModuleMeta = useMemo(
    () => modulesQuery.data?.find((item) => item.value === selectedModule) ?? null,
    [modulesQuery.data, selectedModule],
  );

  const createJob = useMutation({
    mutationFn: () => {
      if (!fileName || rows.length === 0) {
        throw new Error('Upload a file with at least one valid row before starting the import.');
      }
      return createImportJob({ module: selectedModule, fileName, rows });
    },
    onSuccess: async () => {
      setSuccess(`Import started for ${selectedModuleMeta?.label ?? 'selected module'}.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['import-jobs'] }),
        queryClient.invalidateQueries({ queryKey: ['module', selectedModule] }),
      ]);
      setRows([]);
      setFileName('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    onError: (reason) => {
      setError(reason instanceof Error ? reason.message : 'Unable to start the import.');
    },
  });

  const deleteJob = useMutation({
    mutationFn: (id: string) => deleteImportJob(id),
    onSuccess: async () => {
      setDeleteJobId(null);
      setSelectedJobId(null);
      await queryClient.invalidateQueries({ queryKey: ['import-jobs'] });
    },
    onError: (reason) => {
      setError(reason instanceof Error ? reason.message : 'Unable to delete this import job.');
      setDeleteJobId(null);
    },
  });

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const targetFile = event.target.files?.[0];
    if (!targetFile) return;
    setError('');
    setSuccess('');
    setRows([]);
    setFileName(targetFile.name);

    try {
      const fileBuffer = await targetFile.arrayBuffer();
      const workbook = XLSX.read(fileBuffer, { type: 'array', cellDates: true });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      if (!worksheet) {
        throw new Error('The uploaded workbook does not contain any visible sheets.');
      }

      const rawRows = XLSX.utils.sheet_to_json(worksheet, { raw: false, defval: '', header: 1 }) as Array<Array<string | number | boolean>>;
      const filteredRows = rawRows.filter((row) => Array.isArray(row) && row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== ''));
      if (!filteredRows.length) {
        throw new Error('No rows were found in the selected file.');
      }

      const [headerRow, ...dataRows] = filteredRows;
      const headers = (headerRow as Array<string | number | boolean>).map((value) => String(value ?? '').trim()).filter(Boolean);
      if (!headers.length) {
        throw new Error('The file does not contain a usable header row.');
      }

      const parsedRows = dataRows
        .filter((row) => row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== ''))
        .map((row) => {
          const obj: ImportRow = {};
          headers.forEach((header, index) => {
            const value = row[index];
            obj[header] = value == null ? '' : value;
          });
          return obj;
        });

      if (!parsedRows.length) {
        throw new Error('The spreadsheet contains headers but no data rows to import.');
      }

      setRows(parsedRows.slice(0, 200));
    } catch (fileError) {
      setError(fileError instanceof Error ? fileError.message : 'Unable to read the uploaded file.');
      setRows([]);
      setFileName('');
    }
  }

  async function handleTemplateDownload() {
    const blob = await downloadImportTemplate(selectedModule);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${selectedModule}-template.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const viewedJob = selectedJobQuery.data ?? selectedJobFromList ?? null;
  const canShowSelectedJobModal = Boolean(selectedJobId) && (Boolean(selectedJobFromList) || Boolean(selectedJobQuery.data) || selectedJobQuery.isLoading);

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="text-sm text-slate-500">Data operations</div>
          <h1 className="text-2xl font-semibold text-slate-900">Import Center</h1>
          <p className="mt-1 text-sm text-slate-500">Bulk import CRM data from CSV or Excel files into the existing module structure.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="button-secondary" onClick={handleTemplateDownload}>
            <ArrowDownToLine size={16} /> Download template
          </button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.3fr_2fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <div className="mb-4 flex items-center gap-2">
            <FileSpreadsheet size={18} className="text-brand-700" />
            <h2 className="text-lg font-semibold text-slate-900">Choose a module</h2>
          </div>
          <div className="space-y-3">
            {modulesQuery.data?.map((module: ImportModule) => (
              <button
                key={module.value}
                type="button"
                className={`w-full rounded-xl border p-3 text-left transition ${selectedModule === module.value ? 'border-brand-300 bg-brand-50' : 'border-slate-200 bg-slate-50 hover:border-slate-300'}`}
                onClick={() => setSelectedModule(module.value)}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-900">{module.label}</div>
                    <div className="text-xs text-slate-500">{module.description}</div>
                  </div>
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-white px-2 py-1 text-[10px] font-medium uppercase tracking-wide text-slate-500">
                    {module.requiredFields.join(', ')}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <div className="mb-4 flex items-center gap-2">
            <UploadCloud size={18} className="text-brand-700" />
            <h2 className="text-lg font-semibold text-slate-900">Upload file</h2>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center transition hover:border-brand-300 hover:bg-brand-50">
            <FolderUp className="mb-3 h-10 w-10 text-brand-600" />
            <span className="text-sm font-medium text-slate-700">Choose a CSV or Excel file</span>
            <span className="mt-1 text-xs text-slate-500">Files up to 10MB are supported.</span>
            <input ref={fileInputRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleFileSelect} />
          </label>

          {fileName && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              Selected file: <span className="font-medium">{fileName}</span>
            </div>
          )}

          {rows.length > 0 && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-slate-800">Preview</div>
                  <div className="text-xs text-slate-500">{rows.length} rows ready to import</div>
                </div>
                <button type="button" className="button-primary" onClick={() => createJob.mutate()} disabled={createJob.isPending}>
                  {createJob.isPending ? <Loader2 className="animate-spin" size={16} /> : <CheckCircle2 size={16} />} Start import
                </button>
              </div>

              <div className="max-h-72 overflow-auto rounded-xl border border-slate-200 bg-white">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      {Object.keys(rows[0]).map((key) => (
                        <th key={key} className="border-b border-slate-200 px-2 py-2 font-medium">{key}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 5).map((row, index) => (
                      <tr key={`${row[Object.keys(row)[0]] ?? 'row'}-${index}`} className="align-top">
                        {Object.entries(row).map(([key, value]) => (
                          <td key={`${key}-${index}`} className="border-b border-slate-200 px-2 py-2 text-slate-600">
                            {String(value ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {error && <p className="mt-4 text-sm text-rose-600">{error}</p>}
          {success && <p className="mt-4 text-sm text-emerald-600">{success}</p>}
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
        <div className="mb-4 flex items-center gap-2">
          <RefreshCcw size={18} className="text-brand-700" />
          <h2 className="text-lg font-semibold text-slate-900">Import history</h2>
        </div>

        {jobsQuery.isLoading ? (
          <p className="text-sm text-slate-500">Loading import history...</p>
        ) : jobsQuery.data?.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="px-3 py-2">Module</th>
                  <th className="px-3 py-2">File</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Rows</th>
                  <th className="px-3 py-2">Valid</th>
                  <th className="px-3 py-2">Errors</th>
                  <th className="px-3 py-2">Created</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobsQuery.data.map((job) => (
                  <tr key={job.id} className="border-t border-slate-200 align-top">
                    <td className="px-3 py-2 font-medium capitalize">{job.module}</td>
                    <td className="px-3 py-2">{job.fileName ?? 'Imported file'}</td>
                    <td className="px-3 py-2">
                      <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">{job.status}</span>
                    </td>
                    <td className="px-3 py-2">{job.totalRows ?? 0}</td>
                    <td className="px-3 py-2">{job.validRows ?? 0}</td>
                    <td className="px-3 py-2">{job.invalidRows ?? 0}</td>
                    <td className="px-3 py-2">{job.createdAt ? new Date(job.createdAt).toLocaleString() : '—'}</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <button type="button" className="button-secondary flex items-center gap-1 px-2 py-1.5 text-xs" onClick={() => setSelectedJobId(job.id)}>
                          <Eye size={14} /> View
                        </button>
                        <button type="button" className="button-secondary flex items-center gap-1 px-2 py-1.5 text-xs text-rose-700 hover:border-rose-300 hover:bg-rose-50" onClick={() => setDeleteJobId(job.id)}>
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-500">No import jobs yet. Upload a file to start your first import.</p>
        )}
      </section>

      {canShowSelectedJobModal && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedJobId(null); }}>
          <section className="form-view-dialog" role="dialog" aria-modal="true" aria-labelledby="import-job-title">
            <div className="dialog-heading">
              <div>
                <p className="form-eyebrow">Import details</p>
                <h2 id="import-job-title">{viewedJob?.fileName ?? 'Import job'}</h2>
              </div>
            </div>

            {selectedJobQuery.isLoading ? (
              <p className="text-sm text-slate-500">Loading job details...</p>
            ) : viewedJob ? (
              <div className="space-y-3 text-sm text-slate-700">
                <div className="grid grid-cols-2 gap-3">
                  <div><span className="text-slate-500">Module:</span><div className="font-medium capitalize">{viewedJob.module}</div></div>
                  <div><span className="text-slate-500">Status:</span><div className="font-medium">{viewedJob.status}</div></div>
                  <div><span className="text-slate-500">Rows:</span><div className="font-medium">{viewedJob.totalRows ?? 0}</div></div>
                  <div><span className="text-slate-500">Valid:</span><div className="font-medium">{viewedJob.validRows ?? 0}</div></div>
                  <div><span className="text-slate-500">Errors:</span><div className="font-medium">{viewedJob.invalidRows ?? 0}</div></div>
                  <div><span className="text-slate-500">Created:</span><div className="font-medium">{viewedJob.createdAt ? new Date(viewedJob.createdAt).toLocaleString() : '—'}</div></div>
                </div>
                {viewedJob.completedAt && <div><span className="text-slate-500">Completed:</span><div className="font-medium">{new Date(viewedJob.completedAt).toLocaleString()}</div></div>}
                {viewedJob.errorSummary && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900"><span className="font-medium">Errors:</span><div className="mt-1 whitespace-pre-wrap">{viewedJob.errorSummary}</div></div>}
                {viewedJob.summary && Object.keys(viewedJob.summary).length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="font-medium text-slate-800">Summary</div>
                    <div className="mt-2 space-y-1">
                      {Object.entries(viewedJob.summary).map(([key, value]) => (
                        <div key={key} className="flex justify-between gap-3"><span className="text-slate-500">{key}</span><span className="font-medium text-slate-800">{String(value)}</span></div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-rose-600">{selectedJobQuery.error instanceof Error ? selectedJobQuery.error.message : 'Unable to load this import job.'}</p>
            )}

            <div className="dialog-actions">
              <button type="button" className="button-secondary" onClick={() => setSelectedJobId(null)}>Close</button>
            </div>
          </section>
        </div>
      )}

      {deleteJobId && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleteJob.isPending) setDeleteJobId(null); }}>
          <section className="form-view-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-import-job-title">
            <div className="dialog-heading">
              <div>
                <p className="form-eyebrow">Confirmation</p>
                <h2 id="delete-import-job-title">Delete import job?</h2>
              </div>
              <Trash2 size={22} className="text-amber-600" />
            </div>
            <p className="text-sm text-slate-600">This import history item will be removed from the CRM.</p>
            <div className="dialog-actions">
              <button type="button" className="button-secondary" disabled={deleteJob.isPending} onClick={() => setDeleteJobId(null)}>Cancel</button>
              <button type="button" className="button-primary" disabled={deleteJob.isPending} onClick={() => { deleteJob.mutate(deleteJobId); }}>
                {deleteJob.isPending ? 'Deleting...' : 'Delete job'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
