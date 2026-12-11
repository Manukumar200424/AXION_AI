import { Paperclip, FileText, Trash2, HardDrive, ShieldCheck } from 'lucide-react'
import { DocumentItem } from '../types'

interface KnowledgeViewProps {
  documents: DocumentItem[]
  uploading: boolean
  onUploadFile: (file: File) => void
  onDeleteDocument: (name: string) => void
}

export default function KnowledgeView({
  documents,
  uploading,
  onUploadFile,
  onDeleteDocument,
}: KnowledgeViewProps) {
  function formatDate(dateStr?: string) {
    if (!dateStr) return 'Recently'
    try {
      return new Date(dateStr).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
    } catch {
      return 'Recently'
    }
  }

  return (
    <div className="panel-container">
      <div className="panel-header">
        <div>
          <h2>Your Personal Knowledge Base</h2>
          <p>Documents uploaded here are chunked and vectorized locally for adaptive RAG retrieval.</p>
        </div>
        <label className="primary-action-btn file-upload-btn">
          <Paperclip size={16} />
          <span>{uploading ? 'Processing…' : 'Add Documents'}</span>
          <input
            type="file"
            hidden
            accept=".pdf,.docx,.txt,.md"
            disabled={uploading}
            onChange={(e) => {
              if (e.target.files?.[0]) {
                onUploadFile(e.target.files[0])
                e.target.value = ''
              }
            }}
          />
        </label>
      </div>

      <div className="knowledge-features-row">
        <div className="feature-pill">
          <HardDrive size={15} />
          <span>FAISS Vector Search</span>
        </div>
        <div className="feature-pill">
          <FileText size={15} />
          <span>PDF, DOCX, TXT, MD Support</span>
        </div>
        <div className="feature-pill">
          <ShieldCheck size={15} />
          <span>Isolated to your account</span>
        </div>
      </div>

      <div className="panel-content">
        {documents.length === 0 ? (
          <div className="empty-panel-state">
            <FileText size={44} className="empty-icon" />
            <b>No documents in knowledge base</b>
            <p>Upload files to allow AXION to cite and answer questions based on your own notes and papers.</p>
          </div>
        ) : (
          <div className="documents-grid">
            {documents.map((doc) => (
              <div className="document-card" key={doc.name}>
                <div className="doc-icon-wrap">
                  <FileText size={24} />
                </div>
                <div className="doc-meta">
                  <b className="doc-filename" title={doc.name}>
                    {doc.name}
                  </b>
                  <div className="doc-subinfo">
                    <span className="doc-chunks">{doc.chunks} chunks indexed</span>
                    <span className="doc-date">Added {formatDate(doc.added)}</span>
                  </div>
                </div>
                <button
                  className="doc-delete-btn"
                  onClick={() => {
                    if (window.confirm(`Delete "${doc.name}" from your knowledge base?`)) {
                      onDeleteDocument(doc.name)
                    }
                  }}
                  title="Remove document"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
