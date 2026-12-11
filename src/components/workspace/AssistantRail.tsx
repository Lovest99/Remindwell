import React, { useState } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Button, FlatCheck, ProposalSkeleton } from '../../packages/ui';
import { RW_OVERLAY_VARIANTS, RW_QUICK_TRANSITION, RW_SPRING } from '../../packages/ui/motion';
import { useWorkspace } from '../../shells/WorkspaceContext';
import type { AssistantProposal } from '../../packages/core/assistant/engine';

function ProposalCard({
  proposal,
  onApprove,
  onDismiss,
  onRestore,
}: {
  proposal: AssistantProposal;
  onApprove: (proposal: AssistantProposal, customMessage?: string) => Promise<void>;
  onDismiss: (id: string) => void;
  onRestore: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(proposal.editableMessage ?? '');
  const [busy, setBusy] = useState(false);

  const handleApprove = async () => {
    setBusy(true);
    try {
      await onApprove(proposal, editing ? draft : undefined);
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 18, scale: 0.96 }}
      transition={RW_SPRING}
      className="rw-gloss-card rounded-[12px] border border-[#1E4039] bg-gradient-to-b from-[#0E2420] to-[#081714] rw-specular-rim p-3.5 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-wider text-[#78938C]">
          {proposal.kind === 'reminder'
            ? 'Tomorrow queue'
            : proposal.kind === 'backfill'
            ? 'Waitlist match'
            : 'Deposit follow-up'}
        </span>
        {proposal.status === 'approved' && (
          <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#0D352D] border border-[#195346] px-2 py-0.5 text-[11px] font-medium text-[#A7F3D0]">
            <FlatCheck size={10} strokeWidth={3} />
            Done
          </span>
        )}
      </div>

      <h3 className="text-[14px] font-semibold text-[#FAF8F5] leading-snug">
        {proposal.headline}
      </h3>

      <p className="text-[12px] text-[#9DB5AF] leading-relaxed">{proposal.detail}</p>

      <p className="text-[12px] text-[#78938C] pt-2 border-t border-[#15302B] leading-snug">
        {proposal.reason}
      </p>

      <AnimatePresence initial={false}>
        {editing && proposal.status === 'proposed' && (
          <motion.div
            key="draft-editor"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={RW_QUICK_TRANSITION}
            className="pt-1"
          >
            <label
              htmlFor={`proposal-edit-${proposal.id}`}
              className="block text-[11px] font-medium text-[#9DB5AF] mb-1"
            >
              Message draft
            </label>
            <textarea
              id={`proposal-edit-${proposal.id}`}
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="w-full rounded-[8px] border border-[#244E46] bg-[#071412] text-[#FAF8F5] text-[12px] p-2.5 focus:outline-none focus:border-[#5EEAD4]"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {proposal.status === 'proposed' ? (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#15302B]">
          <Button
            size="sm"
            tone="dark"
            variant="mint"
            loading={busy}
            onClick={() => void handleApprove()}
          >
            Approve
          </Button>
          {proposal.editableMessage && (
            <Button
              size="sm"
              tone="dark"
              variant="secondary"
              disabled={busy}
              onClick={() => setEditing((e) => !e)}
            >
              {editing ? 'Close' : 'Edit'}
            </Button>
          )}
          <Button
            size="sm"
            tone="dark"
            variant="ghost"
            disabled={busy}
            onClick={() => onDismiss(proposal.id)}
          >
            Dismiss
          </Button>
        </div>
      ) : (
        <div className="pt-2 border-t border-[#15302B] flex items-center justify-between text-[12px]">
          <span className="text-[#9DB5AF]">Executed.</span>
          <button
            type="button"
            onClick={() => onRestore(proposal.id)}
            className="text-[#5EEAD4] hover:underline underline-offset-4 cursor-pointer"
          >
            Re-open
          </button>
        </div>
      )}
    </motion.article>
  );
}

function RailBody({ onClose }: { onClose?: () => void }) {
  const {
    loading,
    proposals,
    activeProposalCount,
    approveProposal,
    dismissProposal,
    restoreProposal,
    setCommandOpen,
  } = useWorkspace();

  const visible = proposals.filter((p) => p.status !== 'dismissed');

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3.5 border-b border-[#1E4039] flex items-center justify-between gap-2 shrink-0">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-[14px] font-semibold text-[#FAF8F5]">Assistant</h2>
            {activeProposalCount > 0 && (
              <span className="font-mono tabular-nums text-[11px] rounded-[6px] bg-[#0D352D] border border-[#195346] text-[#A7F3D0] px-1.5 py-0.5">
                {activeProposalCount} ready
              </span>
            )}
          </div>
          <p className="text-[12px] text-[#78938C] mt-0.5">
            Nothing sends without your tap.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close assistant rail"
            className="rw-press min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-[8px] text-[#78938C] hover:text-[#FAF8F5] hover:bg-[#122B27] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {loading ? (
          <ProposalSkeleton />
        ) : visible.length === 0 || activeProposalCount === 0 ? (
          <div className="space-y-3">
            <div className="rw-gloss-card rounded-[12px] border border-[#1E4039] bg-gradient-to-b from-[#0E2420] to-[#081714] p-4 space-y-2">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-[8px] bg-[#0D352D] text-[#A7F3D0]">
                <FlatCheck size={14} strokeWidth={3} />
              </span>
              <p className="text-[14px] font-medium text-[#FAF8F5]">
                Queue is quiet.
              </p>
              <p className="text-[13px] text-[#78938C] leading-relaxed">
                Tomorrow’s reminders and open slots are handled. New suggestions appear automatically if a patient cancels.
              </p>
            </div>
            <AnimatePresence initial={false}>
              {visible.map((proposal) => (
                <ProposalCard
                  key={proposal.id}
                  proposal={proposal}
                  onApprove={approveProposal}
                  onDismiss={dismissProposal}
                  onRestore={restoreProposal}
                />
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {visible.map((proposal) => (
              <ProposalCard
                key={proposal.id}
                proposal={proposal}
                onApprove={approveProposal}
                onDismiss={dismissProposal}
                onRestore={restoreProposal}
              />
            ))}
          </AnimatePresence>
        )}
      </div>

      <div className="p-3.5 border-t border-[#1E4039] shrink-0">
        <button
          type="button"
          onClick={() => {
            onClose?.();
            setCommandOpen(true);
          }}
          className="rw-press w-full min-h-[40px] rounded-[8px] border border-[#1E4039] bg-[#071412]/90 px-3 py-2 flex items-center justify-between text-[13px] text-[#9DB5AF] hover:text-[#FAF8F5] hover:border-[#2C5B52] cursor-pointer shadow-[inset_0_1px_0_rgba(167,243,208,0.06)]"
        >
          <span>Ask or run an action…</span>
          <kbd className="font-mono text-[11px] rounded-[6px] border border-[#1E4039] bg-[#0C1E1B] px-1.5 py-0.5 text-[#78938C]">
            ⌘K
          </kbd>
        </button>
      </div>
    </div>
  );
}

export function AssistantRail() {
  const { assistantOpen, setAssistantOpen } = useWorkspace();

  return (
    <>
      <aside
        aria-label="Assistant proposals"
        className="hidden xl:flex flex-col w-[328px] shrink-0 border-l border-[#1E4039] bg-[#0A1A17]/95 backdrop-blur-md sticky top-[50px] h-[calc(100vh-50px)]"
      >
        <RailBody />
      </aside>

      <AnimatePresence>
        {assistantOpen && (
          <motion.div
            key="assistant-mobile-backdrop"
            variants={RW_OVERLAY_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="xl:hidden fixed inset-0 z-[55] flex justify-end bg-[#040D0B]/70 backdrop-blur-[8px]"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setAssistantOpen(false);
            }}
          >
            <motion.aside
              aria-label="Assistant proposals"
              initial={{ opacity: 0.7, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 36 }}
              transition={RW_SPRING}
              className="w-full max-w-[360px] h-full border-l border-[#244E46] rw-glass-dark flex flex-col"
            >
              <RailBody onClose={() => setAssistantOpen(false)} />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
