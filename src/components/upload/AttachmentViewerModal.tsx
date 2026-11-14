import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Download, FileText, ExternalLink } from 'lucide-react';
import type { FileAttachment } from '../../db/schema';

interface AttachmentViewerModalProps {
  attachment: FileAttachment | null;
  onClose: () => void;
}

export const AttachmentViewerModal: React.FC<AttachmentViewerModalProps> = ({
  attachment,
  onClose,
}) => {
  if (!attachment) return null;

  const isImage = attachment.type.startsWith('image/');
  const isPdf = attachment.type.includes('pdf');

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = attachment.dataUrl;
    a.download = attachment.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-md">
        <div className="fixed inset-0" onClick={onClose} />
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="relative z-10 w-full max-w-2xl bg-surface border border-border rounded-3xl p-5 shadow-2xl flex flex-col max-h-[85vh] overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-border/50 shrink-0">
            <div className="flex items-center gap-2 truncate pr-4">
              <FileText className="w-4 h-4 text-primary shrink-0" />
              <span className="font-display font-semibold text-text text-sm truncate">
                {attachment.name}
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-raised-surface text-text-muted border border-border/50">
                {(attachment.size / 1024).toFixed(0)} KB
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownload}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-raised-surface border border-border hover:border-primary/40 text-xs font-semibold text-text transition-colors"
                title="Download original file"
              >
                <Download className="w-3.5 h-3.5 text-primary" />
                <span className="hidden sm:inline">Download</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-full text-text-muted hover:text-text transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Content Body */}
          <div className="flex-1 overflow-auto p-2 my-2 flex items-center justify-center bg-raised-surface/50 rounded-2xl border border-border/40">
            {isImage ? (
              <img
                src={attachment.dataUrl}
                alt={attachment.name}
                className="max-h-[60vh] max-w-full object-contain rounded-lg shadow-md"
              />
            ) : isPdf ? (
              <iframe
                src={attachment.dataUrl}
                title={attachment.name}
                className="w-full h-[60vh] rounded-lg border-0"
              />
            ) : (
              <div className="text-center py-12">
                <FileText className="w-12 h-12 text-primary/40 mx-auto mb-2" />
                <p className="text-sm font-medium text-text">{attachment.name}</p>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="mt-4 px-4 py-2 rounded-xl bg-primary text-background font-semibold text-xs inline-flex items-center gap-1.5 shadow-md shadow-primary/20"
                >
                  <Download className="w-4 h-4" /> Download to view
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
