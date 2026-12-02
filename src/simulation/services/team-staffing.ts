import type { Employee } from '@domain/entities/employee'
import type { Project } from '@domain/entities/project'
import type { TeamAssignment } from '@domain/value-objects/team-assignment'

/**
 * BATCH-P2-005 §1：员工不分团队，在职即全员参与当前项目。
 * 玩家不再选择投入比例，系统一律按 100% 记入；AI 公司同规则（V1.1）。
 */
export const FULL_ALLOCATION = 1

/** 终态项目不再接受补齐（释放在 DESIGN-G05 v1.7 §3.3） */
function isClosedProject(project: Project): boolean {
  return project.phase === 'LAUNCHED' || project.phase === 'CANCELLED'
}

/**
 * 把公司在职员工补进项目团队。
 *
 * 口径（BATCH-P2-005 §3）：
 * - **只增不删**：已在本项目的人保持原 `allocationRatio`，不覆盖旧存档的历史半投入
 * - **终态不动**：`LAUNCHED` / `CANCELLED` 直接返回原对象（引用相等，调用方可据此判变化）
 * - **幂等**：无新增时返回原对象，不会产生版本号漂移
 */
export function staffWithAllHired(project: Project, employees: readonly Employee[]): Project {
  if (isClosedProject(project)) return project

  const present = new Set(project.teamAssignments.map((a) => a.employeeId))
  const additions: TeamAssignment[] = []
  for (const employee of employees) {
    if (employee.companyId !== project.companyId) continue
    if (employee.status !== 'hired') continue
    if (present.has(employee.id)) continue
    additions.push({
      employeeId: employee.id,
      projectId: project.id,
      allocationRatio: FULL_ALLOCATION,
      roleOnProject: 'generalist',
    })
  }
  if (additions.length === 0) return project

  return {
    ...project,
    teamAssignments: [...project.teamAssignments, ...additions],
    version: project.version + 1,
  }
}
