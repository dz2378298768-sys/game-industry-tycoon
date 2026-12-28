import type { Project } from '@domain/entities/project'
import { ModalShell } from './modal-shell'
import { formatMoney, t, useGameStore } from '@ui/state/game-store'

interface Props {
  project: Project
  onClose: () => void
}

export function CancelProjectConfirmation({ project, onClose }: Props) {
  const { cancelProject } = useGameStore()
  return (
    <ModalShell title={t('project.abort.title')} onClose={onClose} footer={<>
      <button className="btn btn-secondary" onClick={onClose}>{t('project.abort.keep')}</button>
      <button className="btn btn-danger" onClick={() => {
        if (cancelProject(project.id)?.success) onClose()
      }}>{t('project.abort.confirm')}</button>
    </>}>
      <p>{t('project.abort.body').replace('{name}', project.productName || project.name).replace('{amount}', formatMoney(project.budgetSpentCents))}</p>
    </ModalShell>
  )
}
