// @covers scripts/admin-issue-controller.ts
// @covers scripts/lib/adminIssueController.ts
// @covers scripts/lib/adminIssueConcurrency.ts
// @covers ops/admin-issue-controller/worker-extension.mjs
// @covers ops/admin-issue-controller/controller.json.example
// @covers ops/admin-issue-controller/admin-issue-controller.service
// @covers package.json
// @covers .gitignore

import { execFileSync, spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  statSync,
  truncateSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { deflateSync } from 'node:zlib'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  AdminIssueDeploymentRunError,
  AdminIssueNewInputError,
  AdminIssueProvenanceError,
  AdminIssueRepairableValidationError,
  AdminIssueTodoSourceDriftError,
  AdminIssueWorkerDeferredError,
  assertDeploymentRunSucceeded,
  assertDeploymentCoversMergeSha,
  assertCandidateReleaseCurrent,
  assertExactCandidateSnapshot,
  assertFrontendOnlyRecovery,
  assertPausedCandidateUnchanged,
  assertExistingReleasePullRequestEvidence,
  assertExistingReleaseVerificationSnapshot,
  assertSuccessfulLayoutWorkflowRun,
  automatedLayoutJobVerdict,
  assertResolvedWithoutPullRequestSnapshot,
  assertSuccessfulRequiredChecksForHead,
  assertIssueCommentBodyContainsVisualEvidence,
  assertInstalledResearchMountRetryController,
  assertFreshFinalizationInputs,
  assertNoNewInputsBeforeClose,
  assertProtectedResearchMountRepair,
  assertResearchMountRetryObservation,
  assertResearchMountRetryRecord,
  assertResearchOnlyOutcome,
  assertWorkerHostConfigurationSafe,
  assertWorkerClaimCanStart,
  assertWorkerChangesSafe,
  assertPullRequestBinding,
  assertPullRequestContainsVisualEvidence,
  buildCopilotWorkerArgs,
  createSharedGitRunner,
  buildWorkerMcpConfig,
  extractFinalAssistantResponse,
  buildInitialInput,
  buildGitHubIssueRecord,
  buildWorkerPrompt,
  canonicalWorkerIssueBody,
  autoRetryDue,
  blockedCommentReceipt,
  blockedRetryPlan,
  changedFiles,
  classifyPullRequestHead,
  closeIssueWithReceipt,
  completeAdminTodoGuarded,
  collectVisualEvidenceReceipts,
  collectResearchMockupReceipts,
  commitIsAncestor,
  controllerClosedIssueDisposition,
  createCommittedDiffReceipt,
  deploymentRecoveryDue,
  ensureRunnerTrustRotation,
  existingReleaseRecoveryDue,
  findExactMergeCommit,
  frontendRecoveryObservationDue,
  focusedLayoutAcceptanceScenarios,
  focusedLayoutPlaywrightConfig,
  handleLateOwnerInput,
  handleResearchOnlyQuestion,
  isolatedWorkerConfig,
  githubIssueInputFetchPlan,
  githubRepositoryFromRemote,
  indexGitHubOpenIssues,
  hasRecoverableDeployment,
  hasRecoverableExistingRelease,
  hasRecoverableTransition,
  interruptedSnapshotCloseRecoveryDue,
  issueBodyMediaPlan,
  isControllerOwnedCloseWindow,
  latestSuccessfulDeploymentRunPath,
  layoutWorkflowRunsPath,
  layoutEvidenceRequeueAllowed,
  loadAdminIssueControllerConfig,
  loadAdminIssueControllerState,
  materializeWorkerInputAttachments,
  masterRedIssueDetails,
  dispatchedWorkflowRunId,
  layoutReplayPollDeferred,
  ownerFiledBodyEdit,
  ownerRetriageStartGeneration,
  mediaInputRequired,
  mediaSourceExternalId,
  mergedReleaseWaitStillCurrent,
  markFrontendOnlyRecoveryObserved,
  parseResearchMountRetryArgs,
  parseOwnerSlashCommand,
  postMergeLayoutFailurePlan,
  prepareCommittedCandidate,
  prepareCopilotHome,
  prepareGitHubMediaInput,
  prepareReopenedMedia,
  publishPullRequestIssueComment,
  publishResearchMockups,
  pullRequestBodyWithVisualEvidence,
  pushCandidate,
  queueHostResearchMountRetry,
  queueVerifiedLayoutEvidence,
  queueReopenedMediaInputs,
  reconcileClosedIssueRecord,
  readWorktreeSnapshot,
  researchOnlyDecision,
  researchOnlyRequested,
  resumeInterruptedSnapshotClose,
  restoreReadyOutcomeFromWorkerLog,
  runCommand,
  selectWorkerHassMcpConfig,
  shouldRetryWorkerSessionWithoutName,
  shouldVerifyExistingPullRequestVisualEvidence,
  summarizeFailedCheckLogs,
  synchronizeCandidateBase,
  unreviewableIssueMedia,
  waitForMergedPullRequest,
  workerInputAttachments,
  workerMediaAttachmentArgs,
  workerMcpConfigPath,
  workerPermissionArgs,
  workerSessionExists,
  workerInputSnapshot,
  updateWorkflowDigestConfig,
  validationCommands,
  workerMutableInfrastructurePaths,
  generatedOnlyConflict,
  ensureLabels,
  withControllerLock,
  workflowDigestRotationRequired,
  assertClaudeWorkerHostConfigurationSafe,
  buildClaudeWorkerArgs,
  buildClaudeWorkerMcpConfig,
  buildWorkerStdin,
  claudeWorkerPermissionArgs,
  parseWorkerRunOutcome,
  prepareClaudeHome,
  readClaudeWorkerCredential,
  workerClaudeMcpConfigPath,
  workerClaudeSessionExists,
  workerCommitTrailer,
  isCommandSpawnFailure,
  workerMediaContentBlocks,
  trustedOwnerFiledIssue,
} from './admin-issue-controller'
import { AdminIssueProviderLimitError } from './lib/adminIssueProviderLimits'
import {
  CONTROLLER_COMMENT_MARKER,
  adminTodoCompletionRequired,
  adminIssueMarker,
  appendIssueInput,
  authorizedIosFollowUp,
  assertAdminIssueControllerState,
  assertCandidateAuthorized,
  assertCandidateVisualEvidence,
  assertFinalizationAuthorized,
  assertLayoutFinalizationAuthorized,
  baselineAdminIssueState,
  beginAdminIssueGeneration,
  branchNameForIssue,
  candidateRequiresVisualEvidence,
  canonicalIssueTextForIos,
  clearTodoIntakeReceipts,
  confirmTodoAttachmentUpload,
  controllerReceiptMarker,
  deploymentReceiptIsAccepted,
  formatBlockedComment,
  formatCompletionComment,
  formatLayoutCompletionComment,
  formatPullRequestComment,
  formatQuestionsComment,
  formatResolvedWithoutPrComment,
  formatSubmittedImageMarkdown,
  formatVisualEvidenceMarkdown,
  isTrustedIssueComment,
  githubAutomationIssueMarker,
  githubAutomationIssueUid,
  issueBody,
  issueTitle,
  markIssueInputsProcessed,
  migrateAdminIssueControllerState,
  neutralizeGitHubClosingReferences,
  parseAdminTodoAttachments,
  parseWorkerOutcome,
  pendingIssueInputs,
  recordTodoIntakeFailure,
  retainTodoAttachmentUploads,
  reserveTodoAttachmentUpload,
  reauthorizePersistedIosFollowUp,
  REQUIRED_DEPLOYMENT_VERIFIED_PATHS,
  sessionNameForIssue,
  todoIntakeKey,
  todoFingerprint,
  type AdminIssueRecord,
  type AdminIssueControllerState,
  type AdminIssueDiffReceipt,
  type AdminIssueValidationReceipt,
  type AdminIssueWorkerOutcome,
} from './lib/adminIssueController'
import { discoverEmbeddedGitHubMedia } from './lib/adminIssueMedia'
import {
  AdminIssueWorkerPool,
  AsyncSerial,
  beginIssueReleaseClaim,
  beginIssueWorkerClaim,
  completionRepairRecords,
  finishIssueReleaseClaim,
  finishIssueWorkerClaim,
  guardedIssueRecords,
  pendingIssueWorkers,
  recoverInterruptedIssueWorkers,
  runParallelSupervisorTick,
  withTodoIntakeFailure,
  withIssueReleaseClaim,
} from './lib/adminIssueConcurrency'
import type { EvidenceWorkflowRun } from './lib/adminIssueWorkflowEvidence'

const temporaryDirectories: string[] = []

afterEach(() => {
  for (const path of temporaryDirectories.splice(0)) {
    rmSync(path, { force: true, recursive: true })
  }
})

function record(): AdminIssueRecord {
  return {
    commentCursor: 0,
    createdAt: '2026-09-20T12:00:00.000Z',
    description: 'The final content gap does not match the navigation gap.',
    generation: 1,
    inputRevision: 1,
    inputs: [
      {
        body: 'The final content gap does not match the navigation gap.',
        createdAt: '2026-09-20T12:00:00.000Z',
        externalId: 'todo:one',
        revision: 1,
        source: 'todo-created',
      },
    ],
    issueNumber: 321,
    issueUrl: 'https://github.com/SFenton/ha-sfenton-react-dash/issues/321',
    phase: 'queued',
    processedRevision: 0,
    provenance: { kind: 'none' },
    receipts: {},
    repairAttempts: 0,
    sessionName: 'admin-issue-321-task-1',
    taskFingerprint: 'fingerprint',
    title: 'Fix terminal page spacing',
    uid: 'task-1',
    updatedAt: '2026-09-20T12:00:00.000Z',
    workerRuns: 0,
  }
}

async function researchMountRetryFixture() {
  const root = mkdtempSync(join(homedir(), '.admin-issue-host-retry-test-'))
  temporaryDirectories.push(root)
  const worktreeRoot = join(root, 'worktrees')
  const worktreePath = join(worktreeRoot, 'issue-242-g1')
  const branch = 'copilot/admin-todo-242-g1-fixture'
  mkdirSync(worktreePath, { recursive: true })
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: worktreePath, encoding: 'utf8' }).trim()
  git('init', '--quiet', `--initial-branch=${branch}`)
  git('config', 'user.name', 'Host retry test fixture')
  git('config', 'user.email', 'host-retry@example.invalid')
  mkdirSync(join(worktreePath, 'src'))
  writeFileSync(join(worktreePath, 'src/locked.ts'), 'export const unchanged = true\n')
  git('add', 'src/locked.ts')
  git('commit', '--quiet', '-m', 'Temporary base for retry tests')
  const preparedBaseSha = git('rev-parse', 'HEAD')
  const hash = (value: string) => createHash('sha256').update(value).digest('hex')
  const uid = '9ec721c0-b834-11f1-9e46-525400aeeeef'
  const summary = "Research music room vacuum dock controls. I don't want you to actually go implement anything yet"
  const ownerBody = 'Show me mockups of each example'
  const ownerUpdatedAt = '2026-09-25T05:40:08Z'
  const fingerprint = todoFingerprint(summary, '')
  const issue = record()
  issue.uid = uid
  issue.issueNumber = 242
  issue.issueUrl = 'https://github.com/SFenton/ha-sfenton-react-dash/issues/242'
  issue.createdAt = '2026-09-24T23:00:00Z'
  issue.title = issueTitle(summary)
  issue.description = ''
  issue.taskFingerprint = fingerprint
  issue.sessionName = sessionNameForIssue(issue.issueNumber, uid)
  issue.branch = branch
  issue.worktreePath = worktreePath
  issue.provenance = {
    kind: 'active',
    epoch: 'host-retry-fixture',
    generation: 1,
    preparedBaseSha,
    resyncAttempts: 0,
    revision: 0,
  }
  const reportBody = issueBody({ description: '', summary, uid })
  issue.issueBodySha256 = hash(reportBody)
  issue.inputs = [
    {
      body: '',
      createdAt: issue.createdAt,
      externalId: `todo:${fingerprint}`,
      processedAt: '2026-09-24T23:35:04Z',
      revision: 1,
      source: 'todo-created',
    },
    {
      body: ownerBody,
      bodySha256: hash(ownerBody),
      createdAt: ownerUpdatedAt,
      externalId: mediaSourceExternalId('comment', 101, ownerUpdatedAt, ownerBody),
      processedAt: '2026-09-25T05:46:11Z',
      revision: 2,
      source: 'issue-comment',
      sourceKey: 'comment:101',
      sourceUpdatedAt: ownerUpdatedAt,
    },
  ]
  issue.inputRevision = 2
  issue.processedRevision = 2
  issue.phase = 'blocked'
  issue.workerRuns = 2
  issue.commentCursor = 102
  issue.receipts = {
    githubIssueCreatedAt: issue.createdAt,
    researchOnlyScope: 'true',
    sessionCreatedAt: issue.createdAt,
    lastWorkerRunAt: '2026-09-25T05:46:11Z',
  }
  const blocked = parseWorkerOutcome(JSON.stringify({
    decision: 'blocked',
    iosFollowUp: { reason: '', required: false },
    questions: [],
    reason: 'Artifact generation, pinned-copy validation, and pixel inspection are blocked because ' +
      '`admin_issue_workspace` cannot start its container: Docker cannot create the ' +
      '`/workspace/.cache` mountpoint on the read-only root filesystem. ' +
      'No alternative filesystem or rendering tool is authorized.',
    schemaVersion: 1,
    summary: 'The three requested mockups cannot be generated while Docker fails to start.',
    visualEvidence: [],
  }))
  if (blocked.decision !== 'blocked') throw new Error('Expected blocked worker fixture')
  issue.lastOutcome = blocked
  const question = parseWorkerOutcome(JSON.stringify({
    decision: 'needs_input',
    iosFollowUp: { reason: '', required: false },
    questions: [{
      options: [
        'Separate scopes: one control for room and one for dock',
        'Conservative session-only controls: cancel only the session',
        'Pre-wash lockout: no stop until movement',
      ],
      question: 'Which control policy should a later implementation pursue?',
      recommendation: 'Separate scopes',
    }],
    schemaVersion: 1,
    summary: 'Three alternatives were proposed for review.',
    visualEvidence: [],
  }))
  if (question.decision !== 'needs_input') throw new Error('Expected prior question fixture')
  const ownerUser = { id: 3988463, login: 'SFenton' }
  const comments: Parameters<typeof assertResearchMountRetryObservation>[3]['comments'] = [
    {
      author_association: 'OWNER',
      body: formatQuestionsComment(uid, 1, question),
      created_at: '2026-09-24T23:35:04Z',
      id: 100,
      updated_at: '2026-09-24T23:35:04Z',
      user: ownerUser,
    },
    {
      author_association: 'OWNER',
      body: ownerBody,
      created_at: ownerUpdatedAt,
      id: 101,
      updated_at: ownerUpdatedAt,
      user: ownerUser,
    },
    {
      author_association: 'OWNER',
      body: formatBlockedComment(uid, 2, blocked),
      created_at: '2026-09-25T05:46:11Z',
      id: 102,
      updated_at: '2026-09-25T05:46:11Z',
      user: ownerUser,
    },
  ]
  const config = {
    ownerId: ownerUser.id,
    ownerLogin: ownerUser.login,
    repository: 'SFenton/ha-sfenton-react-dash',
    requiredCheckAppId: 15368,
    requiredChecks: ['Playwright gate'],
    stateDirectory: join(root, 'state'),
    workerExtensionPath: join(root, 'installed', 'worker-extension.mjs'),
    worktreeRoot,
  }
  const observation: Parameters<typeof assertResearchMountRetryObservation>[3] = {
    issue: {
      author_association: 'OWNER',
      body: reportBody,
      created_at: issue.createdAt,
      html_url: issue.issueUrl,
      number: issue.issueNumber,
      state: 'open',
      title: issue.title,
      updated_at: comments[2].updated_at ?? '',
      user: ownerUser,
    },
    comments,
    todoItems: [{ description: '', status: 'needs_action', summary, uid }],
    worktree: await readWorktreeSnapshot(worktreePath),
    changed: [],
    remoteBranch: '',
  }
  const repaired = [
    'assertIgnoredWorkspacePath(workspace, ".cache/worker-mountpoint")',
    'await ensureWorkspaceDirectory(workspace, ".cache")',
    'const relativePath = `artifacts/admin-issue-${issueNumber}/research`',
    '...researchArtifactMounts',
  ].join('\n')
  const pr: Parameters<typeof assertProtectedResearchMountRepair>[1] = {
    base: { ref: 'master', repo: { full_name: config.repository } },
    head: {
      ref: 'copilot/issue-242-research-artifacts-release-20260926',
      repo: { full_name: config.repository },
      sha: 'b'.repeat(40),
    },
    body: 'Enable safe research mockups',
    draft: false,
    html_url: `https://github.com/${config.repository}/pull/270`,
    merge_commit_sha: 'c'.repeat(40),
    merged_at: '2026-09-26T09:00:00Z',
    number: 270,
    state: 'closed',
    user: ownerUser,
  }
  const checks: Parameters<typeof assertProtectedResearchMountRepair>[2] = [{
    app: { id: config.requiredCheckAppId },
    completed_at: '2026-09-26T08:59:00Z',
    conclusion: 'success',
    details_url: null,
    id: 9001,
    name: 'Playwright gate',
    status: 'completed',
  }]
  const repairEvidence: Parameters<typeof assertProtectedResearchMountRepair>[3] = {
    headExtension: repaired,
    installedExtension: repaired,
    masterExtension: repaired,
    masterSha: 'd'.repeat(40),
    mergeIsAncestor: true,
    mergeParents: ['a'.repeat(40), pr.head.sha],
    mergedExtension: repaired,
    priorExtension: 'legacy read-only mount without a precreated .cache',
  }
  const proof = assertProtectedResearchMountRepair(config, pr, checks, repairEvidence)
  const state = controllerState(issue)
  state.activeUid = undefined
  assertAdminIssueControllerState(state)
  return { config, issue, observation, proof, pr, checks, repairEvidence, root, state, worktreePath }
}

function mockupPng(red: number) {
  const chunk = (name: string, data: Buffer) => {
    const payload = Buffer.concat([Buffer.from(name), data])
    let crc = 0xffffffff
    for (const byte of payload) {
      crc ^= byte
      for (let bit = 0; bit < 8; bit += 1) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
      }
    }
    const length = Buffer.alloc(4)
    const checksum = Buffer.alloc(4)
    length.writeUInt32BE(data.length)
    checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0)
    return Buffer.concat([length, payload, checksum])
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(1, 0)
  header.writeUInt32BE(1, 4)
  header[8] = 8
  header[9] = 2
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.from([0, red, 64, 128]))),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function workerExtensionFixture() {
  const root = mkdtempSync(join(homedir(), '.admin-issue-extension-test-'))
  temporaryDirectories.push(root)
  const extensionPath = join(root, 'worker-extension.mjs')
  const driverPath = join(root, 'node_modules/drive-worker.mjs')
  const dockerBin = join(root, 'node_modules/.worker-test-bin')
  const dockerArgsPath = join(root, 'node_modules/worker-docker-args.txt')
  mkdirSync(join(root, 'src'), { mode: 0o700 })
  mkdirSync(dockerBin, { recursive: true })
  writeFileSync(join(root, '.gitignore'), '.cache/\nartifacts/\nnode_modules/\n.env.development\n')
  writeFileSync(join(root, 'src/locked.txt'), 'immutable\n')
  writeFileSync(join(root, '.env.development'), 'synthetic-test-only\n')
  copyFileSync(
    resolve(process.cwd(), 'ops/admin-issue-controller/worker-extension.mjs'),
    extensionPath,
  )
  // Drives the MCP stdio server through one tools/call, the way Copilot CLI does.
  writeFileSync(driverPath, [
    'import { spawn } from "node:child_process";',
    'const server = spawn(process.execPath, [process.argv[2]], { stdio: ["pipe", "pipe", "inherit"] });',
    'let buffer = "";',
    'server.stdout.on("data", (chunk) => {',
    '  buffer += chunk;',
    '  for (const line of buffer.split("\\n").slice(0, -1)) {',
    '    const message = JSON.parse(line);',
    '    if (message.id !== 2) continue;',
    '    const text = message.result.content[0].text;',
    '    server.kill();',
    '    if (message.result.isError) { process.stderr.write(text); process.exit(1); }',
    '    process.stdout.write(JSON.stringify({ resultType: "success", textResultForLlm: text }));',
    '    process.exit(0);',
    '  }',
    '  buffer = buffer.slice(buffer.lastIndexOf("\\n") + 1);',
    '});',
    'const send = (message) => server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\\n`);',
    'send({ id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } });',
    'send({ method: "notifications/initialized" });',
    'send({ id: 2, method: "tools/call", params: { name: "admin_issue_workspace", arguments: {',
    '  command: process.env.ADMIN_ISSUE_TEST_COMMAND ?? "printf worker-smoke-ok",',
    '  timeout_seconds: 60,',
    '} } });',
  ].join('\n'))
  writeFileSync(join(dockerBin, 'docker'), [
    '#!/bin/sh',
    `printf '%s\\n' "$@" > "${dockerArgsPath}"`,
    'printf "worker-smoke-ok\\n"',
  ].join('\n'), { mode: 0o700 })
  execFileSync('git', ['init', '--quiet'], { cwd: root })
  execFileSync('git', ['add', '.gitignore', 'src/locked.txt', 'worker-extension.mjs'], {
    cwd: root,
  })
  execFileSync('git', [
    '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
    'commit', '--quiet', '-m', 'Temporary worker test fixture',
  ], { cwd: root })
  const run = (
    overrides: Record<string, string> = {},
    fakeDocker = true,
  ) => spawnSync(process.execPath, [driverPath, extensionPath], {
    cwd: root,
    encoding: 'utf8',
    env: {
      ADMIN_ISSUE_CONTAINER_UID: 'a'.repeat(64),
      ADMIN_ISSUE_GIT_COMMON_DIR: join(root, '.git'),
      ADMIN_ISSUE_NUMBER: '242',
      ADMIN_ISSUE_READ_ONLY: '1',
      ADMIN_ISSUE_WORKER_IMAGE: `sha256:${'b'.repeat(64)}`,
      ADMIN_ISSUE_WORKSPACE: root,
      PATH: `${fakeDocker ? `${dockerBin}:` : ''}${process.env.PATH ?? '/usr/bin:/bin'}`,
      ...overrides,
    },
    timeout: 90_000,
  })
  return { dockerArgsPath, root, run }
}

function approvedDonetickIssue() {
  const issue = record()
  const summary = 'Remove Fridge clean and both bathroom cleans from Donetick'
  const originalIssueBody = issueBody({ description: '', summary, uid: issue.uid })
  issue.title = summary
  issue.description = summary
  issue.inputs[0].body = summary
  const holdAt = '2026-09-24T20:41:49Z'
  appendIssueInput(issue, {
    body: 'Controller rollout safety hold (posted by Copilot, not an operator approval): Do not implement, edit, delete, or deploy this issue yet.',
    createdAt: holdAt,
    externalId: 'comment:500',
    source: 'issue-comment',
    sourceKey: 'comment:500',
    sourceUpdatedAt: holdAt,
  })
  const questionAt = '2026-09-24T23:09:55Z'
  const approvalAt = '2026-09-25T05:42:02Z'
  const user = { id: 3988463, login: 'SFenton' }
  const commentBase = { author_association: 'OWNER', user }
  const question = {
    ...commentBase,
    body: formatQuestionsComment(issue.uid, 2, {
      decision: 'needs_input',
      iosFollowUp: { reason: '', required: false },
      questions: [{
        options: [
          'Approve permanent deletion of all three task IDs',
          'Approve only selected task IDs; specify which',
          'Do not delete; keep all three tasks',
          'Defer until dependencies can be inspected',
        ],
        question: 'Do you approve permanently deleting Fridge Clean (169), Clean Guest Bathroom (180), and Clean Master Bathroom (181)?',
      }],
      schemaVersion: 1,
      summary: 'The three recurring tasks were identified.',
      visualEvidence: [],
    }),
    created_at: questionAt,
    id: 501,
    updated_at: questionAt,
  }
  const reply = {
    ...commentBase,
    body: 'Approve',
    created_at: approvalAt,
    id: 502,
    updated_at: approvalAt,
  }
  appendIssueInput(issue, {
    body: reply.body,
    createdAt: approvalAt,
    externalId: 'comment:502',
    source: 'issue-comment',
    sourceKey: 'comment:502',
    sourceUpdatedAt: approvalAt,
  })
  issue.processedRevision = issue.inputRevision
  issue.phase = 'blocked'
  issue.lastOutcome = {
    decision: 'blocked',
    iosFollowUp: { reason: '', required: false },
    questions: [],
    reason: 'The research-only worker could not call donetick.delete_task',
    schemaVersion: 1,
    summary: 'The approved task could not be completed.',
    visualEvidence: [],
  }
  return {
    context: {
      comments: [
        { ...commentBase, body: issue.inputs[1].body, created_at: holdAt, id: 500, updated_at: holdAt },
        question,
        reply,
      ],
      ownerId: user.id,
      ownerLogin: user.login,
    },
    issue,
    originalIssueBody,
    question,
    reply,
  }
}

function awaitingLayoutEvidence(): AdminIssueRecord {
  const issue = record()
  issue.origin = 'github-automation'
  issue.automationKind = 'layout'
  issue.phase = 'awaiting-user'
  issue.processedRevision = issue.inputRevision
  issue.inputs[0].source = 'github-issue'
  issue.lastOutcome = {
    decision: 'needs_input',
    iosFollowUp: { reason: '', required: false },
    questions: [{
      options: ['Failed-step log and layout-artifact summary', 'Neither is retrievable'],
      question: 'Which original failure evidence can be attached for run 123?',
    }],
    schemaVersion: 1,
    summary: 'Original CI evidence is unavailable to the worker.',
    visualEvidence: [],
  }
  return issue
}

describe('bounded issue worker admission', () => {
  it('runs only changed managed layout scenarios through guarded mobile and desktop mock contexts', () => {
    const contractDiff = [
      'diff --git a/e2e/layout/contracts.ts b/e2e/layout/contracts.ts',
      '@@ -448,5 +448,5 @@',
      '   navigation: {',
      "-    family: 'page-shell-grid', states: ['home', 'back-page'],",
      "+    family: 'page-shell-grid', states: ['home', 'back-page', 'restricted-settings'],",
      '   },',
      '   host: {',
    ].join('\n')
    expect(focusedLayoutAcceptanceScenarios(contractDiff)).toEqual(['navigation'])
    const commands = validationCommands(
      ['e2e/layout-acceptance.spec.ts', 'scripts/layout/verify.test.ts'],
      'layout',
      contractDiff,
    ).map(({ command }) => command)
    expect(commands).toContain('npx vitest run \'scripts/layout/verify.test.ts\'')
    expect(commands).toContain('npm run layout:check')
    expect(commands).toContain(
      "npx playwright test 'e2e/layout-acceptance.spec.ts' --config=/controller-layout/layout.config.cjs --project=mobile --project=desktop --grep 'layout contract: (navigation)$' --forbid-only --workers=2 --retries=0",
    )
    expect(commands.join('\n')).not.toContain('layout:run')
    expect(commands.join('\n')).not.toContain("npx playwright test 'e2e/layout-acceptance.spec.ts'\n")
    const source = readFileSync(resolve(process.cwd(), 'scripts/admin-issue-controller.ts'), 'utf8')
    expect(source).toContain("mkdtempSync(join(config.stateDirectory, 'layout-validation-'))")
    expect(source).toContain('dst=/controller-layout,readonly')
    expect(() => validationCommands(['e2e/layout-acceptance.spec.ts'], undefined, contractDiff))
      .toThrow('Only a trusted layout issue')
    expect(() => validationCommands(['e2e/layout-acceptance.spec.ts'], 'layout'))
      .toThrow('explicitly changed scenario contract')
    expect(() => focusedLayoutAcceptanceScenarios(
      '@@ -3,1 +3,1 @@\n-  unknown: true\n+  unknown: false\n',
    )).toThrow('focused scenario')

    const root = mkdtempSync(join(homedir(), '.admin-issue-controller-layout-config-test-'))
    temporaryDirectories.push(root)
    const configPath = join(root, 'layout.config.cjs')
    writeFileSync(configPath, focusedLayoutPlaywrightConfig(process.cwd()), { mode: 0o600 })
    const listed = execFileSync(
      resolve(process.cwd(), 'node_modules/.bin/playwright'),
      ['test', 'e2e/layout-acceptance.spec.ts', '--config', configPath, '--project=mobile', '--project=desktop',
        '--grep', 'layout contract: (navigation)$', '--list'],
      { cwd: process.cwd(), encoding: 'utf8' },
    )
    expect(listed).toContain('[mobile] › layout-acceptance.spec.ts:')
    expect(listed).toContain('[desktop] › layout-acceptance.spec.ts:')
    expect(listed).toContain('Total: 2 tests in 1 file')
    expect(() => focusedLayoutPlaywrightConfig('relative/workspace')).toThrow('absolute workspace')
  })

  it('shares open issue discovery and keeps editable comments prompt while closed paused issues cost no reads', () => {
    const paused = record()
    paused.phase = 'paused'
    expect(githubIssueInputFetchPlan(paused, false)).toBe('skip')
    expect(githubIssueInputFetchPlan(paused, true)).toBe('open-snapshot')
    paused.receipts.issueCloseAttemptAt = '2026-09-24T16:01:00.000Z'
    expect(githubIssueInputFetchPlan(paused, false)).toBe('direct-lookup')
    delete paused.receipts.issueCloseAttemptAt
    paused.receipts.issueClosedAt = '2026-09-24T16:01:00.000Z'
    expect(githubIssueInputFetchPlan(paused, false)).toBe('direct-lookup')

    const completed = record()
    completed.phase = 'completed'
    expect(githubIssueInputFetchPlan(completed, false)).toBe('skip')
    expect(githubIssueInputFetchPlan(completed, true)).toBe('skip')
    const awaiting = record()
    awaiting.phase = 'awaiting-user'
    expect(githubIssueInputFetchPlan(awaiting, true)).toBe('open-snapshot')
    expect(githubIssueInputFetchPlan(awaiting, false)).toBe('direct-lookup')

    delete paused.receipts.issueClosedAt
    const plans = [
      ...Array.from({ length: 11 }, () => githubIssueInputFetchPlan(paused, false)),
      ...Array.from({ length: 9 }, () => githubIssueInputFetchPlan(awaiting, true)),
      githubIssueInputFetchPlan(awaiting, false),
    ]
    expect(plans.filter((plan) => plan === 'skip')).toHaveLength(11)
    expect(plans.filter((plan) => plan === 'open-snapshot')).toHaveLength(9)
    expect(plans.filter((plan) => plan === 'direct-lookup')).toHaveLength(1)
    const issueReads = 1 + plans.filter((plan) => plan !== 'skip').length +
      plans.filter((plan) => plan === 'direct-lookup').length
    expect(issueReads).toBe(12)

    const source = readFileSync(resolve(process.cwd(), 'scripts/admin-issue-controller.ts'), 'utf8')
    expect(source.match(/const openIssues = await reconcileGitHubIssues\(config, state\)/g))
      .toHaveLength(3)
    expect(source.match(/await reconcileGitHubInputs\(config, state, openIssues\)/g))
      .toHaveLength(3)
    expect(source).toContain('const comments = await listIssueComments(config, record.issueNumber)')
  })

  it('rechecks stale closed and duplicate open-list entries without blocking a release', () => {
    const { needsExactLookup, openByNumber } = indexGitHubOpenIssues([
      { number: 235, state: 'closed' },
      { number: 238, state: 'open' },
      { number: 238, state: 'open' },
      { number: 240, state: 'open' },
    ])
    expect([...openByNumber.keys()]).toEqual([240])
    expect([...needsExactLookup].sort()).toEqual([235, 238])
    const recentlyClosed = record()
    recentlyClosed.phase = 'deploying'
    recentlyClosed.receipts.issueClosedAt = '2026-09-24T16:00:00.000Z'
    expect(githubIssueInputFetchPlan(recentlyClosed, false, needsExactLookup.has(235)))
      .toBe('direct-lookup')
    const manuallyPaused = record()
    manuallyPaused.phase = 'paused'
    expect(githubIssueInputFetchPlan(manuallyPaused, false, needsExactLookup.has(235)))
      .toBe('direct-lookup')
    manuallyPaused.phase = 'completed'
    expect(githubIssueInputFetchPlan(manuallyPaused, false, true)).toBe('skip')
    expect(() => indexGitHubOpenIssues([{ number: NaN, state: 'open' }]))
      .toThrow('invalid issue identity')

    const source = readFileSync(resolve(process.cwd(), 'scripts/admin-issue-controller.ts'), 'utf8')
    expect(source).toContain('const issue = openIssue ?? await getIssue(config, record.issueNumber)')
  })

  it('keeps later todo intake running after a failed item but propagates a failed receipt', async () => {
    const attempted: string[] = []
    const failures: string[] = []
    for (const uid of ['unavailable', 'available']) {
      await withTodoIntakeFailure(uid, async () => {
        attempted.push(uid)
        if (uid === 'unavailable') throw new Error('attachment lookup failed')
      }, async (item) => { failures.push(item) })
    }
    expect(attempted).toEqual(['unavailable', 'available'])
    expect(failures).toEqual(['unavailable'])
    await expect(withTodoIntakeFailure('unavailable', async () => {
      throw new Error('attachment lookup failed')
    }, async () => {
      throw new Error('intake receipt could not be persisted')
    })).rejects.toThrow('receipt could not be persisted')
  })

  it('runs exactly ten distinct UIDs while an eleventh waits and intake still proceeds', async () => {
    const resolvers: Array<() => void> = []
    const releaseResolvers: Array<() => void> = []
    const diagnosticResolvers: Array<() => void> = []
    const failures: string[] = []
    const pool = new AdminIssueWorkerPool(10, async (uid) => { failures.push(uid) })
    const release = new AdminIssueWorkerPool(1, async (uid) => { failures.push(uid) })
    const diagnostics = new AdminIssueWorkerPool(1, async (uid) => { failures.push(uid) })
    const intake = new AsyncSerial()
    const records = Array.from({ length: 11 }, (_, index) => {
      const issue = record()
      issue.uid = `task-${index + 1}`
      issue.issueNumber = index + 1
      return issue
    })
    const state = { issues: Object.fromEntries(records.map((issue) => [issue.uid, issue])) }
    let intakePolls = 0
    const reconcile = async () => await intake.run(async () => { intakePolls += 1 })
    const runWorker = async () =>
      await new Promise<void>((resolve) => { resolvers.push(resolve) })
    const runRelease = async () =>
      await new Promise<void>((resolve) => { releaseResolvers.push(resolve) })
    const runDiagnostics = async () =>
      await new Promise<void>((resolve) => { diagnosticResolvers.push(resolve) })
    expect(await runParallelSupervisorTick(
      state, pool, release, diagnostics, reconcile, runWorker, runRelease, runDiagnostics,
    )).toEqual({ admitted: 10, releaseStarted: true, diagnosticStarted: true })
    await Promise.resolve()
    expect(pool.size).toBe(10)
    expect(resolvers).toHaveLength(10)
    expect(release.size).toBe(1)
    expect(releaseResolvers).toHaveLength(1)
    expect(diagnostics.size).toBe(1)
    expect(diagnosticResolvers).toHaveLength(1)
    expect(pool.start(records[0].uid, async () => { throw new Error('duplicate') })).toBe(false)
    expect(pool.start(records[10].uid, async () => { throw new Error('over limit') })).toBe(false)
    expect(await runParallelSupervisorTick(
      state, pool, release, diagnostics, reconcile, runWorker, runRelease, runDiagnostics,
    )).toEqual({ admitted: 0, releaseStarted: false, diagnosticStarted: false })
    expect(intakePolls).toBe(2)
    expect(releaseResolvers).toHaveLength(1)
    expect(diagnosticResolvers).toHaveLength(1)
    resolvers[0]()
    await new Promise<void>((resolve) => setTimeout(resolve, 0))
    expect(pool.size).toBe(9)
    records[0].phase = 'awaiting-user'
    records[0].processedRevision = records[0].inputRevision
    expect(pendingIssueWorkers(state, pool).map((issue) => issue.uid)).toEqual([records[10].uid])
    expect(await runParallelSupervisorTick(
      state, pool, release, diagnostics, reconcile, runWorker, runRelease, runDiagnostics,
    )).toEqual({ admitted: 1, releaseStarted: false, diagnosticStarted: false })
    await Promise.resolve()
    expect(pool.size).toBe(10)
    for (const resolve of resolvers.slice(1)) resolve()
    releaseResolvers[0]()
    diagnosticResolvers[0]()
    await pool.waitForIdle()
    await release.waitForIdle()
    await diagnostics.waitForIdle()
    expect(failures).toEqual([])
  })

  it('journals a new image issue while ten workers, release and diagnostics are busy', async () => {
    const state = baselineAdminIssueState([], '2026-09-24T16:00:00.000Z')
    for (let index = 0; index < 10; index += 1) {
      const issue = record()
      issue.uid = `occupied-${index}`
      issue.issueNumber = index + 1
      state.issues[issue.uid] = issue
    }
    const workers = new AdminIssueWorkerPool(10, async () => {})
    const release = new AdminIssueWorkerPool(1, async () => {})
    const diagnostics = new AdminIssueWorkerPool(1, async () => {})
    const waiting: Array<() => void> = []
    let finishBackground!: () => void
    const background = new Promise<void>((resolve) => { finishBackground = resolve })
    let polls = 0
    const uid = 'new-camera-report'
    const attachment = {
      id: '11111111-1111-4111-8111-111111111111',
      localPath: '/private/image-input/11111111-1111-4111-8111-111111111111.png',
      mediaType: 'image/png' as const,
      name: 'camera.png',
      sha256: 'a'.repeat(64),
      sizeBytes: 2_241_798,
    }
    const asset = 'https://github.com/user-attachments/assets/11111111-1111-1111-1111-111111111111'
    const reconcile = async () => {
      polls += 1
      if (polls !== 2) return
      reserveTodoAttachmentUpload(state, uid, attachment, '2026-09-24T16:01:00.000Z')
      confirmTodoAttachmentUpload(state, uid, attachment.id, asset)
      const issue = record()
      issue.uid = uid
      issue.issueNumber = 337
      issue.inputs[0].attachments = [{ ...attachment, githubUrl: asset }]
      state.issues[uid] = issue
      clearTodoIntakeReceipts(state, uid)
    }
    const runWorker = async () =>
      await new Promise<void>((resolve) => { waiting.push(resolve) })
    await runParallelSupervisorTick(
      state, workers, release, diagnostics, reconcile, runWorker,
      async () => await background, async () => await background,
    )
    await Promise.resolve()
    expect(workers.size).toBe(10)
    expect((await runParallelSupervisorTick(
      state, workers, release, diagnostics, reconcile, runWorker,
      async () => await background, async () => await background,
    )).admitted).toBe(0)
    expect(state.issues[uid].inputs[0].attachments?.[0]).toMatchObject({
      githubUrl: asset,
      sha256: attachment.sha256,
      sizeBytes: attachment.sizeBytes,
    })
    expect(() => assertAdminIssueControllerState(state)).not.toThrow()
    for (const done of waiting) done()
    finishBackground()
    await Promise.all([workers.waitForIdle(), release.waitForIdle(), diagnostics.waitForIdle()])
  })

  it('serializes overlapping intake callbacks so they cannot publish the same UID twice', async () => {
    const serial = new AsyncSerial()
    const order: string[] = []
    let resume!: () => void
    const first = serial.run(async () => {
      order.push('first started')
      await new Promise<void>((resolve) => { resume = resolve })
      order.push('first finished')
    })
    const second = serial.run(async () => { order.push('second started') })
    await new Promise<void>((resolve) => setTimeout(resolve, 0))
    expect(order).toEqual(['first started'])
    resume()
    await Promise.all([first, second])
    expect(order).toEqual(['first started', 'first finished', 'second started'])
  })

  it('releases failed slots and surfaces a failed worker error handler', async () => {
    const failures: string[] = []
    const pool = new AdminIssueWorkerPool(2, async (uid) => { failures.push(uid) })
    expect(pool.start('one', async () => { throw new Error('worker failed') })).toBe(true)
    await pool.waitForIdle()
    expect(failures).toEqual(['one'])
    expect(pool.size).toBe(0)
    const fatal = new AdminIssueWorkerPool(1, async () => { throw new Error('journal failed') })
    expect(fatal.start('two', async () => { throw new Error('worker failed') })).toBe(true)
    await expect(fatal.waitForIdle()).rejects.toThrow('error handling failed')
    expect(() => new AdminIssueWorkerPool(11, async () => {})).toThrow('between 1 and 10')
  })

  it('fences worker generation and revision while input changes remain pending', () => {
    const issue = record()
    const claim = beginIssueWorkerClaim(issue, 'claim-1', '2026-09-24T16:00:00.000Z')
    const snapshot = workerInputSnapshot(issue, claim.inputRevision)
    expect(() => assertWorkerClaimCanStart(issue, claim)).not.toThrow()
    expect(() => beginIssueWorkerClaim(issue, 'claim-2', '2026-09-24T16:00:01.000Z'))
      .toThrow('already has an active worker')
    appendIssueInput(issue, {
      body: 'New owner feedback',
      createdAt: '2026-09-24T16:00:02.000Z',
      externalId: 'comment:999',
      source: 'issue-comment',
    })
    issue.phase = 'queued'
    expect(() => assertWorkerClaimCanStart(issue, claim))
      .toThrow(AdminIssueWorkerDeferredError)

    expect(snapshot.inputs).toHaveLength(1)
    expect(buildWorkerPrompt(snapshot)).not.toContain('New owner feedback')
    markIssueInputsProcessed(issue, claim.inputRevision, '2026-09-24T16:01:00.000Z')
    expect(issue.processedRevision).toBe(1)
    expect(issue.inputRevision).toBe(2)
    expect(() => finishIssueWorkerClaim(issue, { ...claim, id: 'wrong-claim' }))
      .toThrow('claim changed')
    finishIssueWorkerClaim(issue, claim)
    expect(issue.workerClaim).toBeUndefined()
    expect(issue.inputRevision).toBeGreaterThan(issue.processedRevision)
    issue.provenance = {
      kind: 'legacy-untrusted',
      migratedAt: '2026-09-24T16:01:00.000Z',
      reason: 'v1-missing-exact-provenance',
    }
    const laterClaim = beginIssueWorkerClaim(issue, 'claim-3', '2026-09-24T16:02:00.000Z')
    expect(() => assertWorkerClaimCanStart(issue, laterClaim))
      .toThrow('provenance changed')
  })

  it('never closes a resolved issue with owner input received during an asynchronous release', () => {
    const issue = record()
    expect(() => assertNoNewInputsBeforeClose(issue)).toThrow('cannot be closed')
    markIssueInputsProcessed(issue, issue.inputRevision, '2026-09-24T16:00:00.000Z')
    expect(() => assertNoNewInputsBeforeClose(issue)).not.toThrow()
    appendIssueInput(issue, {
      body: 'A correction arrived while checks completed',
      createdAt: '2026-09-24T16:01:00.000Z',
      externalId: 'comment:late',
      source: 'issue-comment',
    })
    expect(() => assertNoNewInputsBeforeClose(issue)).toThrow('cannot be closed')
    expect(() => assertNoNewInputsBeforeClose(issue)).toThrow(AdminIssueNewInputError)
  })

  it('keeps exact merged release waits alive for late feedback but fences repair and identity drift', () => {
    const issue = record()
    authorizeRecord(issue)
    if (issue.provenance.kind !== 'active' || !issue.provenance.merge) {
      throw new Error('Expected verified merge provenance')
    }
    delete issue.provenance.deployment
    issue.phase = 'deploying'
    const generation = issue.generation
    const mergeSha = issue.provenance.merge.mergeSha
    expect(mergedReleaseWaitStillCurrent(issue, generation, mergeSha)).toBe(true)
    appendIssueInput(issue, {
      body: 'The merged fix needs a follow-up',
      createdAt: '2026-09-24T16:01:00.000Z',
      externalId: 'comment:post-merge',
      source: 'issue-comment',
    })
    expect(issue.inputRevision).toBeGreaterThan(issue.processedRevision)
    expect(mergedReleaseWaitStillCurrent(issue, generation, mergeSha)).toBe(true)
    issue.automationKind = 'layout'
    expect(mergedReleaseWaitStillCurrent(issue, generation, mergeSha)).toBe(true)

    issue.receipts.issueCloseAttemptAt = '2026-09-24T16:02:00.000Z'
    expect(mergedReleaseWaitStillCurrent(issue, generation, mergeSha)).toBe(false)
    delete issue.receipts.issueCloseAttemptAt
    issue.receipts.todoCompletionAttemptAt = '2026-09-24T16:02:01.000Z'
    expect(mergedReleaseWaitStillCurrent(issue, generation, mergeSha)).toBe(false)
    delete issue.receipts.todoCompletionAttemptAt
    issue.phase = 'paused'
    expect(mergedReleaseWaitStillCurrent(issue, generation, mergeSha)).toBe(false)
    issue.phase = 'deploying'
    expect(mergedReleaseWaitStillCurrent(issue, generation + 1, mergeSha)).toBe(false)
    expect(mergedReleaseWaitStillCurrent(issue, generation, 'f'.repeat(40))).toBe(false)
    issue.provenance = { kind: 'none' }
    expect(mergedReleaseWaitStillCurrent(issue, generation, mergeSha)).toBe(false)
  })

  it('reopens a controller-closed issue for late input without completing stale HA work', async () => {
    const issue = record()
    markIssueInputsProcessed(issue, issue.inputRevision, '2026-09-24T16:00:00.000Z')
    appendIssueInput(issue, {
      body: 'Owner correction during finalization',
      createdAt: '2026-09-24T16:01:00.000Z',
      externalId: 'comment:late-finalization',
      source: 'issue-comment',
    })
    issue.phase = 'resolving'
    let reopened = 0
    let generations = 0
    let persisted = 0
    const actions = {
      persist: () => { persisted += 1 },
      reopenIssue: async () => { reopened += 1 },
      startNewGeneration: async () => {
        generations += 1
        beginAdminIssueGeneration(issue, '2026-09-24T16:02:00.000Z')
      },
    }
    await handleLateOwnerInput(issue, actions)
    expect({ reopened, generations, phase: issue.phase }).toEqual({
      reopened: 0, generations: 0, phase: 'queued',
    })
    expect(issue.inputRevision).toBeGreaterThan(issue.processedRevision)
    issue.phase = 'resolving'
    issue.receipts.issueClosedAt = '2026-09-24T16:02:00.000Z'
    await handleLateOwnerInput(issue, actions)
    expect({ reopened, generations, phase: issue.phase }).toEqual({
      reopened: 1, generations: 1, phase: 'queued',
    })
    expect(issue.receipts.issueClosedAt).toBeUndefined()
    expect(issue.receipts.todoCompletedAt).toBeUndefined()
    expect(issue.generation).toBe(2)
    expect(persisted).toBe(3)

    const merged = record()
    authorizeRecord(merged)
    if (merged.provenance.kind !== 'active') throw new Error('Expected active candidate')
    delete merged.provenance.deployment
    appendIssueInput(merged, {
      body: 'Owner correction before exact deployment',
      createdAt: '2026-09-24T16:03:00.000Z',
      externalId: 'comment:deployment-follow-up',
      source: 'issue-comment',
    })
    merged.phase = 'deploying'
    await handleLateOwnerInput(merged, {
      ...actions,
      startNewGeneration: async () => { throw new Error('Unverified release cannot advance generation') },
    })
    expect(merged.phase).toBe('deploying')
    expect(merged.inputRevision).toBeGreaterThan(merged.processedRevision)
  })

  it('routes interrupted HA completion to release repair rather than starting a new worker', () => {
    const issue = record()
    const state = baselineAdminIssueState([], '2026-09-24T16:00:00.000Z')
    state.issues[issue.uid] = issue
    markIssueInputsProcessed(issue, issue.inputRevision, '2026-09-24T16:00:00.000Z')
    appendIssueInput(issue, {
      body: 'New owner instructions during HA completion',
      createdAt: '2026-09-24T16:01:00.000Z',
      externalId: 'comment:ha-completion-race',
      source: 'issue-comment',
    })
    issue.phase = 'queued'
    issue.receipts.todoCompletionAttemptAt = '2026-09-24T16:00:30.000Z'
    const workers = new AdminIssueWorkerPool(10, async () => {})
    expect(pendingIssueWorkers(state, workers)).toEqual([])
    expect(completionRepairRecords(state, workers)).toEqual([issue])
    delete issue.receipts.todoCompletionAttemptAt
    expect(completionRepairRecords(state, workers)).toEqual([])
    expect(pendingIssueWorkers(state, workers)).toEqual([issue])
  })

  it('recovers a controller-owned close interrupted before its journal receipt', async () => {
    const issue = record()
    authorizeRecord(issue)
    issue.phase = 'blocked'
    issue.branch = 'copilot/admin-todo-321-g1'
    issue.worktreePath = '/private/issue-321-g1'
    issue.workerRuns = 2
    issue.receipts.controllerBlockedReason =
      'No-PR resolution cannot retain candidate, pull-request, merge, or deployment state'
    const marker = controllerReceiptMarker(
      issue.uid, `existing-release-r${issue.processedRevision}`,
    )
    let saved: AdminIssueRecord | undefined
    let writes = 0
    let closed = false
    await expect(closeIssueWithReceipt(
      issue,
      () => {
        writes += 1
        if (writes === 1) saved = structuredClone(issue)
        else throw new Error('Crash after GitHub accepted the close request')
      },
      async () => { closed = true },
    )).rejects.toThrow('Crash after GitHub accepted')
    if (!saved) throw new Error('Missing pre-close journal snapshot')
    expect(closed).toBe(true)
    expect(saved.receipts.issueCloseAttemptAt).toBeDefined()
    const comments = [{ body: marker }]
    expect(isControllerOwnedCloseWindow(saved, 'closed')).toBe(true)
    expect(controllerClosedIssueDisposition(saved, comments)).toBe('existing-release')
    reconcileClosedIssueRecord(saved, 'existing-release', '2026-09-24T16:04:00.000Z')
    expect(saved.phase).toBe('blocked')
    expect(saved.receipts.issueClosedAt).toBeDefined()
    expect(saved.receipts.manuallyClosedAt).toBeUndefined()
    expect(hasRecoverableExistingRelease(saved)).toBe(true)
    const ownerComment = {
      author_association: 'OWNER',
      body: 'New owner context while completion is pending',
      id: 900,
      user: { id: 3988463, login: 'SFenton' },
    }
    expect(isTrustedIssueComment(ownerComment, 3988463, 'SFenton')).toBe(true)
    if (isControllerOwnedCloseWindow(saved, 'closed')) {
      appendIssueInput(saved, {
        body: ownerComment.body,
        createdAt: '2026-09-24T16:04:01.000Z',
        externalId: 'comment:closed-window',
        source: 'issue-comment',
      })
    }
    expect(saved.inputRevision).toBeGreaterThan(saved.processedRevision)
    const staleMarker = structuredClone(saved)
    delete staleMarker.receipts.issueClosedAt
    expect(controllerClosedIssueDisposition(staleMarker, comments)).toBe('existing-release')
    expect(isControllerOwnedCloseWindow(staleMarker, 'closed')).toBe(false)
    const manual = record()
    expect(isControllerOwnedCloseWindow(manual, 'closed')).toBe(false)
    reconcileClosedIssueRecord(manual, 'manual', '2026-09-24T16:04:00.000Z')
    expect(manual.phase).toBe('paused')
    await expect(assertFreshFinalizationInputs(manual, async () => {}))
      .rejects.toThrow('manually closed')
  })

  it('replays only the verified controller closure interrupted by a stale issue snapshot', async () => {
    const issue = record()
    authorizeRecord(issue)
    issue.phase = 'blocked'
    issue.workerRuns = 2
    issue.receipts.issueClosedAt = '2026-09-24T16:00:00.000Z'
    issue.receipts.controllerBlockedAt = '2026-09-24T16:00:00.500Z'
    issue.receipts.controllerBlockedReason = 'Open GitHub issue snapshot is inconsistent'
    issue.lastOutcome = {
      decision: 'blocked',
      iosFollowUp: { reason: '', required: false },
      questions: [],
      reason: issue.receipts.controllerBlockedReason,
      schemaVersion: 1,
      summary: 'Completion was interrupted.',
      visualEvidence: [],
    }
    const dueAt = Date.parse('2026-09-24T16:02:00.000Z')
    expect(interruptedSnapshotCloseRecoveryDue(issue, dueAt)).toBe(true)
    const tooLate = structuredClone(issue)
    tooLate.receipts.controllerBlockedAt = '2026-09-24T16:02:00.000Z'
    expect(interruptedSnapshotCloseRecoveryDue(tooLate, dueAt)).toBe(false)
    const unrelated = structuredClone(issue)
    unrelated.receipts.controllerBlockedReason = 'Different provenance failure'
    expect(interruptedSnapshotCloseRecoveryDue(unrelated, dueAt)).toBe(false)
    const incomplete = structuredClone(issue)
    incomplete.receipts.todoCompletionAttemptAt = '2026-09-24T16:00:00.200Z'
    expect(interruptedSnapshotCloseRecoveryDue(incomplete, dueAt)).toBe(false)
    const layout = structuredClone(issue)
    layout.origin = 'github-automation'
    layout.automationKind = 'layout'
    if (layout.provenance.kind !== 'active' || !layout.provenance.merge) {
      throw new Error('Expected merged layout provenance')
    }
    delete layout.provenance.deployment
    layout.provenance.layoutValidation = {
      conclusion: 'success',
      epoch: layout.provenance.epoch,
      generation: layout.generation,
      mergeSha: layout.provenance.merge.mergeSha,
      observedAt: '2026-09-24T15:59:59.000Z',
      revision: layout.processedRevision,
      workflowHeadSha: layout.provenance.merge.mergeSha,
      workflowRunAttempt: 1,
      workflowRunId: 24,
      workflowUrl: 'https://github.com/SFenton/ha-sfenton-react-dash/actions/runs/24',
    }
    expect(interruptedSnapshotCloseRecoveryDue(layout, dueAt)).toBe(true)

    const ready: AdminIssueWorkerOutcome = {
      changeSummary: ['The existing merged fix passed validation.'],
      decision: 'ready_for_pr',
      iosFollowUp: { reason: '', required: false },
      pr: { body: 'Verified candidate', title: 'Verified fix' },
      questions: [],
      review: { approved: true, findings: [] },
      schemaVersion: 1,
      summary: 'Verified existing release.',
      tests: [{ command: 'npm test', result: 'passed' }],
      visualChange: { reason: 'No visible change', required: false },
      visualEvidence: [],
    }
    let persisted = 0
    let reconciled = 0
    await expect(resumeInterruptedSnapshotClose(issue, {
      getComments: async () => [{ body: controllerReceiptMarker(issue.uid, 'completed') }],
      getIssue: async () => ({
        html_url: issue.issueUrl,
        number: issue.issueNumber,
        state: 'closed',
      }),
      persist: () => { persisted += 1 },
      reconcileInputs: async () => { reconciled += 1 },
      restoreOutcome: () => { issue.lastOutcome = ready },
    })).resolves.toBe(true)
    expect({ persisted, reconciled, phase: issue.phase }).toEqual({
      persisted: 2, reconciled: 2, phase: 'deploying',
    })
    expect(issue.receipts.controllerBlockedAt).toBeUndefined()
    expect(issue.receipts.controllerBlockedReason).toBeUndefined()
    expect(issue.receipts.snapshotRecoveryStartedAt).toBeDefined()
    expect(issue.lastOutcome?.decision).toBe('ready_for_pr')

    const missingMarker = structuredClone(unrelated)
    missingMarker.receipts.controllerBlockedReason = 'Open GitHub issue snapshot is inconsistent'
    await expect(resumeInterruptedSnapshotClose(missingMarker, {
      getComments: async () => [],
      getIssue: async () => ({
        html_url: missingMarker.issueUrl,
        number: missingMarker.issueNumber,
        state: 'closed',
      }),
      persist: () => {},
      reconcileInputs: async () => {},
      restoreOutcome: () => { throw new Error('Must not restore without an exact marker') },
    })).rejects.toThrow('completion marker')
    expect(missingMarker.phase).toBe('blocked')
    expect(missingMarker.lastOutcome?.decision).toBe('blocked')
    expect(interruptedSnapshotCloseRecoveryDue(missingMarker)).toBe(false)
  })

  it('leaves a snapshot-blocked closed issue to completion repair when feedback arrives', async () => {
    const issue = record()
    authorizeRecord(issue)
    issue.phase = 'blocked'
    issue.workerRuns = 1
    issue.receipts.issueClosedAt = '2026-09-24T16:00:00.000Z'
    issue.receipts.controllerBlockedAt = '2026-09-24T16:00:00.500Z'
    issue.receipts.controllerBlockedReason = 'Open GitHub issue snapshot is inconsistent'
    issue.lastOutcome = {
      decision: 'blocked',
      iosFollowUp: { reason: '', required: false },
      questions: [],
      reason: issue.receipts.controllerBlockedReason,
      schemaVersion: 1,
      summary: 'Completion was interrupted.',
      visualEvidence: [],
    }
    const afterRemote = structuredClone(issue)
    const remoteRead = vi.fn(async () => ({
      html_url: issue.issueUrl,
      number: issue.issueNumber,
      state: 'closed' as const,
    }))
    await expect(resumeInterruptedSnapshotClose(issue, {
      getComments: async () => [{ body: controllerReceiptMarker(issue.uid, 'completed') }],
      getIssue: remoteRead,
      persist: () => {},
      reconcileInputs: async () => {
        appendIssueInput(issue, {
          body: 'New owner feedback after closure',
          createdAt: '2026-09-24T16:00:01.000Z',
          externalId: 'comment:after-snapshot-block',
          source: 'issue-comment',
        })
      },
      restoreOutcome: () => { throw new Error('Must not restore after owner feedback') },
    })).resolves.toBe(false)
    expect(remoteRead).not.toHaveBeenCalled()
    expect(issue.phase).toBe('blocked')
    const state = baselineAdminIssueState([], '2026-09-24T16:00:00.000Z')
    state.issues[issue.uid] = issue
    expect(completionRepairRecords(state, new AdminIssueWorkerPool(10, async () => {})))
      .toEqual([issue])

    let refreshes = 0
    const secondRemoteRead = vi.fn(async () => ({
      html_url: afterRemote.issueUrl,
      number: afterRemote.issueNumber,
      state: 'closed' as const,
    }))
    await expect(resumeInterruptedSnapshotClose(afterRemote, {
      getComments: async () => [{ body: controllerReceiptMarker(afterRemote.uid, 'completed') }],
      getIssue: secondRemoteRead,
      persist: () => {},
      reconcileInputs: async () => {
        refreshes += 1
        if (refreshes === 2) {
          appendIssueInput(afterRemote, {
            body: 'Owner feedback while the closed issue was verified',
            createdAt: '2026-09-24T16:00:02.000Z',
            externalId: 'comment:during-snapshot-repair',
            source: 'issue-comment',
          })
        }
      },
      restoreOutcome: () => { throw new Error('Must not restore after remote feedback') },
    })).resolves.toBe(false)
    expect(refreshes).toBe(2)
    expect(secondRemoteRead).toHaveBeenCalledTimes(1)
    state.issues[issue.uid] = afterRemote
    expect(completionRepairRecords(state, new AdminIssueWorkerPool(10, async () => {})))
      .toEqual([afterRemote])
  })

  it('reopens HA when owner input arrives while the completion service is in flight', async () => {
    const issue = record()
    markIssueInputsProcessed(issue, issue.inputRevision, '2026-09-24T16:00:00.000Z')
    issue.taskFingerprint = todoFingerprint(issue.title, '')
    const config = {
      completionReceiptEntityId: 'input_text.admin_todo_completion_receipt',
      completionScript: 'script.complete_admin_todo_item',
      todoEntityId: 'todo.groceries',
    }
    let status = 'needs_action'
    let receipt = 'none'
    let beginCompletion!: () => void
    const completionStarted = new Promise<void>((resolve) => { beginCompletion = resolve })
    let finishCompletion!: () => void
    let reopenCount = 0
    let writes = 0
    const client = {
      getItems: async () => [{ uid: issue.uid, summary: issue.title, status }],
      getState: async () => ({ entity_id: config.completionReceiptEntityId, state: receipt }),
      completeItem: async () => {
        beginCompletion()
        await new Promise<void>((resolve) => { finishCompletion = resolve })
        status = 'completed'
        receipt = issue.uid
      },
      reopenItem: async () => {
        reopenCount += 1
        status = 'needs_action'
      },
    }
    const completion = completeAdminTodoGuarded(
      config, client, issue, () => { writes += 1 }, async () => {},
    )
    await completionStarted
    appendIssueInput(issue, {
      body: 'Follow-up while HA completion was pending',
      createdAt: '2026-09-24T16:01:00.000Z',
      externalId: 'todo:late-edit',
      source: 'todo-updated',
    })
    finishCompletion()
    await expect(completion).rejects.toThrow(AdminIssueNewInputError)
    expect(status).toBe('needs_action')
    expect(reopenCount).toBe(1)
    expect(writes).toBeGreaterThanOrEqual(2)
    expect(issue.receipts.todoReopenedAt).toBeDefined()
    expect(issue.receipts.todoCompletedAt).toBeUndefined()
    expect(issue.inputRevision).toBeGreaterThan(issue.processedRevision)
  })

  it('reopens an image-edited HA item changed during the deferred completion service', async () => {
    const issue = record()
    markIssueInputsProcessed(issue, issue.inputRevision, '2026-09-24T16:00:00.000Z')
    let description = 'Original task details'
    issue.taskFingerprint = todoFingerprint(issue.title, description)
    let status = 'needs_action'
    let receipt = 'none'
    let reopens = 0
    let beginCompletion!: () => void
    const completionStarted = new Promise<void>((resolve) => { beginCompletion = resolve })
    let finishCompletion!: () => void
    const config = {
      completionReceiptEntityId: 'input_text.admin_todo_completion_receipt',
      completionScript: 'script.complete_admin_todo_item',
      todoEntityId: 'todo.groceries',
    }
    const client = {
      getItems: async () => [{ uid: issue.uid, summary: issue.title, description, status }],
      getState: async () => ({ entity_id: config.completionReceiptEntityId, state: receipt }),
      completeItem: async () => {
        beginCompletion()
        await new Promise<void>((resolve) => { finishCompletion = resolve })
        status = 'completed'
        receipt = issue.uid
      },
      reopenItem: async () => {
        reopens += 1
        status = 'needs_action'
      },
    }
    const completion = completeAdminTodoGuarded(
      config, client, issue, () => {}, async () => {},
    )
    await completionStarted
    description = 'Original task details\n\nNew image: camera-after.png'
    finishCompletion()
    await expect(completion)
      .rejects.toThrow(AdminIssueTodoSourceDriftError)
    expect(reopens).toBe(1)
    expect(status).toBe('needs_action')
    expect(issue.inputRevision).toBe(issue.processedRevision)
    expect(issue.receipts.todoSourceDriftAt).toBeDefined()
    expect(issue.receipts.todoCompletedAt).toBeUndefined()
    await expect(assertFreshFinalizationInputs(issue, async () => {}))
      .rejects.toThrow(AdminIssueTodoSourceDriftError)
  })

  it('refreshes a trusted closed-issue image comment during HA completion without a polling tick', async () => {
    const issue = record()
    markIssueInputsProcessed(issue, issue.inputRevision, '2026-09-24T16:00:00.000Z')
    issue.taskFingerprint = todoFingerprint(issue.title, '')
    issue.receipts.issueClosedAt = '2026-09-24T16:01:00.000Z'
    const config = {
      completionReceiptEntityId: 'input_text.admin_todo_completion_receipt',
      completionScript: 'script.complete_admin_todo_item',
      todoEntityId: 'todo.groceries',
    }
    let status = 'needs_action'
    let receipt = 'none'
    let beginCompletion!: () => void
    const completionStarted = new Promise<void>((resolve) => { beginCompletion = resolve })
    let finishCompletion!: () => void
    let reopens = 0
    let refreshes = 0
    const comments: Array<{
      author_association: 'OWNER'
      body: string
      id: number
      user: { id: number; login: string }
    }> = []
    const reconcileInputs = async () => {
      refreshes += 1
      if (!isControllerOwnedCloseWindow(issue, 'closed')) return
      for (const comment of comments) {
        if (!isTrustedIssueComment(comment, 3988463, 'SFenton')) continue
        appendIssueInput(issue, {
          body: comment.body,
          createdAt: '2026-09-24T16:02:00.000Z',
          externalId: `comment:${comment.id}`,
          source: 'issue-comment',
        })
      }
    }
    const client = {
      getItems: async () => [{ uid: issue.uid, summary: issue.title, status }],
      getState: async () => ({ entity_id: config.completionReceiptEntityId, state: receipt }),
      completeItem: async () => {
        beginCompletion()
        await new Promise<void>((resolve) => { finishCompletion = resolve })
        status = 'completed'
        receipt = issue.uid
      },
      reopenItem: async () => {
        reopens += 1
        status = 'needs_action'
      },
    }
    const completion = completeAdminTodoGuarded(
      config, client, issue, () => {}, reconcileInputs,
    )
    await completionStarted
    comments.push({
      author_association: 'OWNER',
      body: 'The camera still fails here.\n\n![Updated screenshot](https://github.com/user-attachments/assets/22222222-2222-4222-8222-222222222222)',
      id: 812,
      user: { id: 3988463, login: 'SFenton' },
    })
    finishCompletion()
    await expect(completion).rejects.toThrow(AdminIssueNewInputError)
    expect(refreshes).toBeGreaterThanOrEqual(3)
    expect(status).toBe('needs_action')
    expect(reopens).toBe(1)
    expect(issue.receipts.todoCompletedAt).toBeUndefined()
    let issueReopens = 0
    await handleLateOwnerInput(issue, {
      persist: () => {},
      reopenIssue: async () => { issueReopens += 1 },
      startNewGeneration: async () => { beginAdminIssueGeneration(issue, '2026-09-24T16:03:00.000Z') },
    })
    expect(issueReopens).toBe(1)
    expect(issue.phase).toBe('queued')
    expect(issue.generation).toBe(2)
    expect(issue.receipts.issueClosedAt).toBeUndefined()
    expect(issue.inputRevision).toBeGreaterThan(issue.processedRevision)
  })

  it('blocks a terminal phase when closed-issue feedback arrives during cleanup', async () => {
    const issue = record()
    markIssueInputsProcessed(issue, issue.inputRevision, '2026-09-24T16:00:00.000Z')
    issue.phase = 'deploying'
    issue.receipts.issueClosedAt = '2026-09-24T16:01:00.000Z'
    const state = baselineAdminIssueState([], '2026-09-24T16:00:00.000Z')
    state.issues[issue.uid] = issue
    let cleanupFinished = false
    const reconcileInputs = async () => {
      if (cleanupFinished && isControllerOwnedCloseWindow(issue, 'closed')) {
        appendIssueInput(issue, {
          body: 'The fixed behavior still fails in the screenshot',
          createdAt: '2026-09-24T16:02:00.000Z',
          externalId: 'comment:after-cleanup',
          source: 'issue-comment',
        })
      }
    }
    await assertFreshFinalizationInputs(issue, reconcileInputs)
    cleanupFinished = true
    await expect(assertFreshFinalizationInputs(issue, reconcileInputs))
      .rejects.toThrow(AdminIssueNewInputError)
    expect(issue.phase).not.toBe('completed')
    expect(completionRepairRecords(state, new AdminIssueWorkerPool(10, async () => {})))
      .toEqual([issue])
  })

  it('fences PR publication and merge against newer owner feedback or a changed phase', () => {
    const issue = record()
    markIssueInputsProcessed(issue, issue.inputRevision, '2026-09-24T16:00:00.000Z')
    issue.phase = 'ready-for-pr'
    expect(() => assertCandidateReleaseCurrent(issue, 'ready-for-pr')).not.toThrow()
    issue.phase = 'pull-request'
    expect(() => assertCandidateReleaseCurrent(issue, 'pull-request')).not.toThrow()
    appendIssueInput(issue, {
      body: 'Correction while remote PR metadata was fetched',
      createdAt: '2026-09-24T16:01:00.000Z',
      externalId: 'comment:before-publish',
      source: 'issue-comment',
    })
    issue.phase = 'queued'
    expect(() => assertCandidateReleaseCurrent(issue, 'pull-request'))
      .toThrow(AdminIssueNewInputError)
    markIssueInputsProcessed(issue, issue.inputRevision, '2026-09-24T16:02:00.000Z')
    expect(() => assertCandidateReleaseCurrent(issue, 'pull-request'))
      .toThrow('phase changed')
  })

  it('recovers interrupted claims after restart without losing a pending revision', () => {
    const issue = record()
    const state = baselineAdminIssueState([], '2026-09-24T16:00:00.000Z')
    state.issues[issue.uid] = issue
    beginIssueWorkerClaim(issue, 'interrupted-claim', '2026-09-24T16:00:01.000Z')
    expect(() => assertAdminIssueControllerState(state)).not.toThrow()
    expect(recoverInterruptedIssueWorkers(state, '2026-09-24T16:01:00.000Z')).toBe(1)
    expect(issue.phase).toBe('queued')
    expect(issue.workerClaim).toBeUndefined()
    expect(issue.receipts.workerInterruptedClaimId).toBe('interrupted-claim')
    expect(recoverInterruptedIssueWorkers(state, '2026-09-24T16:01:01.000Z')).toBe(0)
    issue.receipts.workerRetryAfter = '2026-09-24T16:05:00.000Z'
    const pool = new AdminIssueWorkerPool(1, async () => {})
    expect(pendingIssueWorkers(state, pool, Date.parse('2026-09-24T16:04:59.000Z')))
      .toEqual([])
    expect(pendingIssueWorkers(state, pool, Date.parse('2026-09-24T16:05:01.000Z')))
      .toEqual([issue])

    const deferred: AdminIssueRecord = { ...record(), issueNumber: 302, uid: 'provider-deferred', receipts: {} }
    deferred.phase = 'paused'
    deferred.receipts.workerCopilotLimitRetryAt = '2026-10-02T11:00:00.000Z'
    state.issues[deferred.uid] = deferred
    // Claude Code remains available as the fallback while only Copilot is limited.
    expect(pendingIssueWorkers(state, pool, Date.parse('2026-10-02T10:59:59.000Z')))
      .toEqual([issue])
    deferred.receipts.workerClaudeLimitRetryAt = '2026-10-02T12:00:00.000Z'
    expect(pendingIssueWorkers(state, pool, Date.parse('2026-10-02T10:59:59.000Z')))
      .toEqual([])
    expect(pendingIssueWorkers(state, pool, Date.parse('2026-10-02T11:00:01.000Z')))
      .toEqual([issue])
  })

  it('fences new input behind an active release claim and recovers that claim after restart', () => {
    const issue = record()
    const state = baselineAdminIssueState([], '2026-09-24T16:00:00.000Z')
    state.issues[issue.uid] = issue
    const pool = new AdminIssueWorkerPool(10, async () => {})
    const claim = beginIssueReleaseClaim(issue, 'release-1', '2026-09-24T16:00:01.000Z')
    expect(() => assertAdminIssueControllerState(state)).not.toThrow()
    appendIssueInput(issue, {
      body: 'Owner correction while release awaits CI',
      createdAt: '2026-09-24T16:00:02.000Z',
      externalId: 'comment:while-release',
      source: 'issue-comment',
    })
    issue.phase = 'queued'
    expect(pendingIssueWorkers(state, pool)).toEqual([])
    expect(() => beginIssueWorkerClaim(issue, 'worker-2', '2026-09-24T16:00:03.000Z'))
      .toThrow('already has an active worker or release')
    finishIssueReleaseClaim(issue, claim)
    expect(pendingIssueWorkers(state, pool)).toEqual([issue])
    beginIssueReleaseClaim(issue, 'release-2', '2026-09-24T16:00:04.000Z')
    expect(recoverInterruptedIssueWorkers(state, '2026-09-24T16:01:00.000Z')).toBe(1)
    expect(issue.releaseClaim).toBeUndefined()
    expect(issue.receipts.releaseInterruptedClaimId).toBe('release-2')
    expect(pendingIssueWorkers(state, pool)).toEqual([issue])
  })

  it('holds release ownership across asynchronous waits before admitting the same UID', async () => {
    const issue = record()
    const state = baselineAdminIssueState([], '2026-09-24T16:00:00.000Z')
    state.issues[issue.uid] = issue
    const pool = new AdminIssueWorkerPool(10, async () => {})
    let release!: () => void
    let writes = 0
    const pending = withIssueReleaseClaim(
      issue,
      'release-while-checking',
      '2026-09-24T16:00:01.000Z',
      () => { writes += 1 },
      async () => await new Promise<void>((resolve) => { release = resolve }),
    )
    appendIssueInput(issue, {
      body: 'Owner comment after check started',
      createdAt: '2026-09-24T16:00:02.000Z',
      externalId: 'comment:late-release',
      source: 'issue-comment',
    })
    issue.phase = 'queued'
    expect(pendingIssueWorkers(state, pool)).toEqual([])
    expect(writes).toBe(1)
    release()
    await pending
    expect(writes).toBe(2)
    expect(pendingIssueWorkers(state, pool)).toEqual([issue])
  })

  it('routes legacy and quarantined issues to the release guard instead of an unsafe worker', () => {
    const legacy = record()
    legacy.provenance = {
      kind: 'legacy-untrusted',
      migratedAt: '2026-09-24T16:00:00.000Z',
      reason: 'v1-missing-exact-provenance',
    }
    const quarantined = record()
    quarantined.uid = 'quarantined'
    quarantined.provenance = {
      epoch: 'epoch-1',
      generation: 1,
      kind: 'active',
      preparedBaseSha: 'a'.repeat(40),
      quarantine: {
        detectedAt: '2026-09-24T16:00:00.000Z',
        diagnosticsSha256: 'b'.repeat(64),
        reason: 'Candidate metadata changed unexpectedly',
      },
      resyncAttempts: 0,
      revision: 0,
    }
    const ready = record()
    ready.uid = 'ready'
    const state = { issues: {
      [legacy.uid]: legacy,
      [quarantined.uid]: quarantined,
      [ready.uid]: ready,
    } }
    const pool = new AdminIssueWorkerPool(10, async () => {})
    expect(pendingIssueWorkers(state, pool).map((issue) => issue.uid)).toEqual(['ready'])
    expect(guardedIssueRecords(state, pool).map((issue) => issue.uid))
      .toEqual([legacy.uid, quarantined.uid])
  })
})

describe('controller label and triage receipts', () => {
  it('creates only missing repository labels and memoizes the result', async () => {
    const calls: Array<{ endpoint: string; method: string; body?: unknown }> = []
    const config = { repository: 'SFenton/labels-test' } as Parameters<typeof ensureLabels>[0]
    const request = async <T>(
      _config: Parameters<typeof ensureLabels>[0],
      method: 'DELETE' | 'GET' | 'POST' | 'PATCH',
      endpoint: string,
      body?: unknown,
    ) => {
      calls.push({ body, endpoint, method })
      if (method === 'GET') return [{ name: 'status:queued' }] as T
      return { name: (body as { name: string }).name } as T
    }
    await ensureLabels(config, [
      { color: 'ffffff', description: 'Queued', name: 'status:queued' },
      { color: '000000', description: 'Bug', name: 'type:bug' },
    ], request)
    await ensureLabels(config, [
      { color: '000000', description: 'Bug', name: 'type:bug' },
    ], request)
    expect(calls).toEqual([
      {
        endpoint: 'repos/SFenton/labels-test/labels?per_page=100&page=1',
        method: 'GET',
      },
      {
        body: { color: '000000', description: 'Bug', name: 'type:bug' },
        endpoint: 'repos/SFenton/labels-test/labels',
        method: 'POST',
      },
    ])
  })

  it('accepts strict triage records and rejects unknown triage keys', () => {
    const outcome = {
      decision: 'needs_input',
      iosFollowUp: { reason: '', required: false },
      questions: [{ options: ['Keep investigating', 'Stop'], question: 'Continue?' }],
      schemaVersion: 1,
      summary: 'More evidence is needed.',
      triage: {
        acceptance: ['State the expected behavior.'],
        areas: ['dashboard'],
        confidence: 0.75,
        kind: 'bug',
        mediaReviewed: ['before.png'],
        summary: 'A dashboard behavior regression.',
      },
      visualEvidence: [],
    }
    expect(parseWorkerOutcome(JSON.stringify(outcome)).triage).toEqual(outcome.triage)
    expect(() => parseWorkerOutcome(JSON.stringify({
      ...outcome,
      triage: { ...outcome.triage, unexpected: true },
    }))).toThrow('triage contains an unknown field')
  })

  it('validates persisted triage and deployment history', () => {
    const issue = record()
    issue.lastOutcome = parseWorkerOutcome(JSON.stringify({
      decision: 'blocked',
      iosFollowUp: { reason: '', required: false },
      questions: [],
      reason: 'The environment is unavailable.',
      schemaVersion: 1,
      summary: 'The controller cannot continue.',
      triage: {
        acceptance: ['Restore the worker environment.'],
        areas: ['controller'],
        confidence: 1,
        kind: 'task',
        summary: 'Controller recovery task.',
      },
      visualEvidence: [],
    }))
    issue.deployHistory = [{
      at: '2026-10-02T10:00:00.000Z',
      decision: 'hold',
      reason: 'Waiting for deployment authorization.',
      toSha: 'a'.repeat(40),
    }]
    expect(() => assertAdminIssueControllerState(controllerState(issue))).not.toThrow()
  })
})

describe('trusted workflow evidence and outstanding decisions', () => {
  const reference = { headSha: 'a'.repeat(40), runId: 123 }
  const observedAt = '2026-09-23T12:10:00.000Z'

  it('queues one exact-run diagnostic input without answering an evidence-only question', () => {
    const issue = awaitingLayoutEvidence()
    const originalOutcome = issue.lastOutcome
    const packet = {
      body: 'Host-verified failed layout run 123: five failed WebKit tests.',
      externalId: `workflow-evidence:123:1:${'b'.repeat(64)}`,
      fingerprint: 'b'.repeat(64),
    }
    expect(layoutEvidenceRequeueAllowed(issue, reference)).toBe(true)
    expect(queueVerifiedLayoutEvidence(issue, reference, packet, observedAt)).toBe(true)
    expect(issue.phase).toBe('queued')
    expect(issue.inputRevision).toBe(2)
    expect(issue.processedRevision).toBe(1)
    expect(issue.inputs[1]).toMatchObject({
      body: packet.body,
      externalId: packet.externalId,
      source: 'workflow-evidence',
    })
    expect(issue.lastOutcome).toBe(originalOutcome)
    markIssueInputsProcessed(issue, issue.inputRevision, observedAt)
    issue.phase = 'awaiting-user'
    expect(layoutEvidenceRequeueAllowed(issue, reference)).toBe(false)
    expect(queueVerifiedLayoutEvidence(issue, reference, packet, observedAt)).toBe(false)
    expect(issue.inputRevision).toBe(2)
  })

  it('never requeues an authorization, product, pending-input, or mismatched question', () => {
    const issue = awaitingLayoutEvidence()
    if (issue.lastOutcome?.decision !== 'needs_input') throw new Error('Expected needs_input')
    issue.lastOutcome.questions[0].reason = 'ci_evidence_unavailable'
    expect(layoutEvidenceRequeueAllowed(issue, reference)).toBe(true)
    issue.lastOutcome.questions[0].question = 'Do you authorize a Home Assistant restart?'
    expect(layoutEvidenceRequeueAllowed(issue, reference)).toBe(false)
    issue.lastOutcome.questions[0].question =
      'Which original failure evidence can be attached for run 123?'
    issue.lastOutcome.questions[0].options[0] = 'Authorize restart and deployment'
    expect(layoutEvidenceRequeueAllowed(issue, reference)).toBe(false)
    issue.lastOutcome.questions[0].options[0] = 'Failed-step log'
    issue.lastOutcome.questions.push({
      options: ['A', 'B'],
      question: 'Should we close the issue?',
    })
    expect(layoutEvidenceRequeueAllowed(issue, reference)).toBe(false)
    issue.lastOutcome.questions.pop()
    expect(layoutEvidenceRequeueAllowed(issue, { ...reference, runId: 124 })).toBe(false)
    issue.automationKind = 'deployment'
    expect(layoutEvidenceRequeueAllowed(issue, reference)).toBe(false)
    issue.automationKind = 'layout'
    issue.processedRevision = 0
    expect(layoutEvidenceRequeueAllowed(issue, reference)).toBe(false)
    issue.processedRevision = 1
    issue.pr = { number: 400, url: 'https://github.com/example/pull/400' }
    expect(layoutEvidenceRequeueAllowed(issue, reference)).toBe(false)
    expect(queueVerifiedLayoutEvidence(issue, reference, {
      body: 'Unbound diagnostic.',
      externalId: `workflow-evidence:999:1:${'b'.repeat(64)}`,
      fingerprint: 'b'.repeat(64),
    }, observedAt)).toBe(false)
  })

  it('validates optional evidence-only question reasons without classifying authorization', () => {
    const issue = awaitingLayoutEvidence()
    const input = issue.lastOutcome
    const marked = parseWorkerOutcome(JSON.stringify({
      ...input,
      questions: [{
        options: ['Attach original log', 'Neither is retrievable'],
        question: 'Which original failure evidence can be attached for run 123?',
        reason: 'ci_evidence_unavailable',
      }],
    }))
    if (marked.decision !== 'needs_input') throw new Error('Expected needs_input')
    expect(marked.questions[0].reason).toBe('ci_evidence_unavailable')
    expect(() => parseWorkerOutcome(JSON.stringify({
      ...input,
      questions: [{
        options: ['Authorize', 'Defer'],
        question: 'Authorize a runtime restart?',
        reason: 'operator_approval',
      }],
    }))).toThrow('reason must be ci_evidence_unavailable')
  })

  it('verifies full v2 frontend delivery and git ancestry without claiming HA activation', async () => {
    const failedSha = 'a'.repeat(40)
    const deployedSha = 'b'.repeat(40)
    const masterSha = 'c'.repeat(40)
    const failed: EvidenceWorkflowRun = {
      conclusion: 'failure',
      created_at: '2026-09-20T12:00:00.000Z',
      event: 'push',
      head_branch: 'master',
      head_sha: failedSha,
      html_url: 'https://github.com/SFenton/ha-sfenton-react-dash/actions/runs/123',
      id: 123,
      name: 'Deploy dashboard',
      path: '.github/workflows/deploy-dashboard.yml',
      run_attempt: 1,
      status: 'completed',
    }
    const successful: EvidenceWorkflowRun = {
      ...failed,
      conclusion: 'success',
      created_at: '2026-09-23T12:00:00.000Z',
      head_sha: deployedSha,
      html_url: 'https://github.com/SFenton/ha-sfenton-react-dash/actions/runs/789',
      id: 789,
    }
    const receipt = {
      deploymentHash: 'c'.repeat(64),
      deployedAt: observedAt,
      deployedSha,
      disposition: 'forward',
      leaseReleased: true,
      manifestHash: 'd'.repeat(64),
      panelRegistered: true,
      runAttempt: 1,
      runId: '789',
      sourceSha: deployedSha,
      status: 'success',
      verifiedPaths: [...REQUIRED_DEPLOYMENT_VERIFIED_PATHS],
      version: 2,
    }
    const ancestry: typeof commitIsAncestor = async (_path, ancestor, descendant) =>
      (ancestor === failedSha && descendant === deployedSha) ||
      (ancestor === deployedSha && descendant === masterSha)
    await expect(assertFrontendOnlyRecovery(
      '/test/repository', failed, successful, receipt, masterSha, ancestry,
    )).resolves.toBeUndefined()
    await expect(assertFrontendOnlyRecovery(
      '/test/repository', failed, successful,
      { ...receipt, deployedSha: 'e'.repeat(40) }, masterSha, ancestry,
    )).rejects.toThrow('does not cover')
    await expect(assertFrontendOnlyRecovery(
      '/test/repository', failed, successful,
      { ...receipt, verifiedPaths: ['index.html'] }, masterSha, ancestry,
    )).rejects.toThrow('accepted, newer')
    await expect(assertFrontendOnlyRecovery(
      '/test/repository', failed, successful,
      { ...receipt, status: 'failed' }, masterSha, ancestry,
    )).rejects.toThrow('accepted, newer')
    await expect(assertFrontendOnlyRecovery(
      '/test/repository', failed, successful,
      { ...receipt, deployedAt: failed.created_at }, masterSha, ancestry,
    )).rejects.toThrow('accepted, newer')

    const issue = awaitingLayoutEvidence()
    issue.automationKind = 'deployment'
    if (issue.lastOutcome?.decision !== 'needs_input') throw new Error('Expected needs_input')
    issue.lastOutcome.questions[0].question = 'Do you authorize a Home Assistant restart?'
    const authorizationQuestion = issue.lastOutcome
    expect(frontendRecoveryObservationDue(issue, Date.parse(observedAt))).toBe(true)
    issue.receipts.frontendRecoveryCheckedAt = observedAt
    expect(frontendRecoveryObservationDue(issue, Date.parse(observedAt) + 120_000)).toBe(false)
    expect(frontendRecoveryObservationDue(issue, Date.parse(observedAt) + 360_000)).toBe(true)
    markFrontendOnlyRecoveryObserved(issue, deployedSha, successful.id, observedAt)
    expect(issue.phase).toBe('awaiting-user')
    expect(issue.lastOutcome).toBe(authorizationQuestion)
    expect(issue.receipts.frontendRecoveryDeployedSha).toBe(deployedSha)
    expect(frontendRecoveryObservationDue(issue, Date.parse(observedAt) + 360_000)).toBe(false)
    expect(() => markFrontendOnlyRecoveryObserved(issue, deployedSha, successful.id, observedAt))
      .toThrow('cannot replace an unresolved decision')
  })
})

describe('deployment runner trust rotation', () => {
  it('rotates only when the protected deployment workflow changed', () => {
    expect(
      workflowDigestRotationRequired(
        ['.github/workflows/deploy-dashboard.yml'],
        '.github/workflows/deploy-dashboard.yml',
      ),
    ).toBe(true)
    expect(
      workflowDigestRotationRequired(
        ['scripts/deploy-dashboard-ci.ts'],
        '.github/workflows/deploy-dashboard.yml',
      ),
    ).toBe(false)
  })

  it('preserves the runner config while replacing only the trusted digest', () => {
    expect(
      updateWorkflowDigestConfig(
        {
          mode: 'production',
          runnerImageId: `sha256:${'a'.repeat(64)}`,
          version: 1,
          workflowSha256: 'b'.repeat(64),
        },
        'c'.repeat(64),
      ),
    ).toEqual({
      mode: 'production',
      runnerImageId: `sha256:${'a'.repeat(64)}`,
      version: 1,
      workflowSha256: 'c'.repeat(64),
    })
  })

  it('rejects malformed runner config and digests', () => {
    expect(() =>
      updateWorkflowDigestConfig(
        { version: 1, workflowSha256: 'b'.repeat(64) },
        'not-a-digest',
      ),
    ).toThrow('workflowSha256')
    expect(() =>
      updateWorkflowDigestConfig(
        { version: 2, workflowSha256: 'b'.repeat(64) },
        'c'.repeat(64),
      ),
    ).toThrow('version')
  })

  it('retries a failed workflow trust rotation before entering deployment', async () => {
    const issue = record()
    authorizeRecord(issue)
    if (issue.provenance.kind !== 'active' || !issue.provenance.candidate) {
      throw new Error('Expected authorized candidate')
    }
    issue.provenance.candidate.diff.files = ['.github/workflows/deploy-dashboard.yml']
    issue.phase = 'pull-request'
    let attempts = 0
    let journalWrites = 0
    const rotate = async () => {
      attempts += 1
      if (attempts === 1) throw new Error('Temporary runner restart failure')
    }
    const persist = () => { journalWrites += 1 }
    const workflowPath = '.github/workflows/deploy-dashboard.yml'
    await expect(ensureRunnerTrustRotation(issue, workflowPath, rotate, persist, 3))
      .rejects.toThrow('Temporary runner restart failure')
    expect(issue.phase).toBe('pull-request')
    expect(issue.receipts.workflowRotationPendingAt).toBeDefined()
    expect(issue.receipts.workflowRotationCompletedAt).toBeUndefined()
    expect(issue.receipts.workflowRotationAttempts).toBe('1')
    await ensureRunnerTrustRotation(issue, workflowPath, rotate, persist, 3)
    expect(attempts).toBe(2)
    expect(journalWrites).toBe(4)
    expect(issue.receipts.workflowRotationPendingAt).toBeUndefined()
    expect(issue.receipts.workflowRotationCompletedAt).toBeDefined()
    const source = readFileSync(resolve(process.cwd(), 'scripts/admin-issue-controller.ts'), 'utf8')
    const merge = source.slice(
      source.indexOf('async function mergePullRequest('),
      source.indexOf('async function downloadAcceptedDeploymentReceipt('),
    )
    expect(merge.indexOf('await ensureRunnerTrustRotation(')).toBeGreaterThan(-1)
    expect(merge.indexOf('await ensureRunnerTrustRotation('))
      .toBeLessThan(merge.indexOf("record.phase = 'deploying'"))
    const another = record()
    authorizeRecord(another)
    if (another.provenance.kind !== 'active' || !another.provenance.candidate) {
      throw new Error('Expected another authorized candidate')
    }
    another.provenance.candidate.diff.files = [workflowPath]
    let exhaustedCalls = 0
    const alwaysFails = async () => {
      exhaustedCalls += 1
      throw new Error('Runner remains unavailable')
    }
    await expect(ensureRunnerTrustRotation(another, workflowPath, alwaysFails, () => {}, 2))
      .rejects.toThrow('Runner remains unavailable')
    await expect(ensureRunnerTrustRotation(another, workflowPath, alwaysFails, () => {}, 2))
      .rejects.toThrow('Runner remains unavailable')
    await expect(ensureRunnerTrustRotation(another, workflowPath, alwaysFails, () => {}, 2))
      .rejects.toThrow('retry limit')
    expect(exhaustedCalls).toBe(2)
  })
})

describe('controller command lifecycle', () => {
  it.skipIf(process.platform === 'win32')(
    'kills the complete subprocess group when a command times out',
    async () => {
      const root = mkdtempSync(join(homedir(), '.admin-issue-controller-process-test-'))
      temporaryDirectories.push(root)
      const pidPath = join(root, 'grandchild.pid')
      const script = [
        "const { spawn } = require('node:child_process')",
        "const { writeFileSync } = require('node:fs')",
        "const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' })",
        'writeFileSync(process.argv[1], String(child.pid))',
        'setInterval(() => {}, 1000)',
      ].join(';')
      let grandchildPid: number | undefined
      const command = runCommand(process.execPath, ['-e', script, pidPath], {
        timeoutMs: 1_000,
      }).then(
        (result) => ({ result }),
        (error: unknown) => ({ error }),
      )
      const processIsAlive = (pid: number) => {
        try {
          process.kill(pid, 0)
          return true
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code === 'ESRCH') return false
          throw error
        }
      }

      try {
        await expect.poll(() => {
          try {
            grandchildPid = Number(readFileSync(pidPath, 'utf8'))
            return Number.isInteger(grandchildPid) && grandchildPid > 0
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false
            throw error
          }
        }).toBe(true)
        await expect.poll(
          () => processIsAlive(grandchildPid as number),
          { timeout: 3_000 },
        ).toBe(false)
        expect(await command).toMatchObject({
          error: expect.objectContaining({
            message: `${process.execPath} timed out after 1000 ms`,
          }),
        })
      } finally {
        if (grandchildPid && processIsAlive(grandchildPid)) {
          process.kill(grandchildPid, 'SIGKILL')
        }
        await command
      }
    },
  )
})

function authorizeRecord(issue: AdminIssueRecord) {
  const baseSha = 'a'.repeat(40)
  const headSha = 'b'.repeat(40)
  const treeSha = 'c'.repeat(40)
  const mergeSha = 'd'.repeat(40)
  issue.processedRevision = issue.inputRevision
  issue.pr = {
    number: 400,
    url: 'https://github.com/SFenton/ha-sfenton-react-dash/pull/400',
  }
  issue.provenance = {
    candidate: {
      checks: {
        epoch: 'epoch-1',
        generation: issue.generation,
        headSha,
        observedAt: '2026-09-20T12:04:00.000Z',
        requiredSetSha256: '3'.repeat(64),
        revision: issue.processedRevision,
        runs: [
          {
            appId: 15368,
            checkRunId: 22,
            completedAt: '2026-09-20T12:04:00.000Z',
            conclusion: 'success',
            name: 'Playwright gate',
          },
        ],
      },
      diff: {
        baseSha,
        entryCount: 1,
        epoch: 'epoch-1',
        files: ['src/App.tsx'],
        generation: issue.generation,
        headSha,
        manifestSha256: '1'.repeat(64),
        mergeBaseSha: baseSha,
        revision: issue.processedRevision,
        treeSha,
      },
      headSha,
      targetBaseSha: baseSha,
      treeSha,
      validation: {
        commands: ['npm run build'],
        commandsSha256: '2'.repeat(64),
        completedAt: '2026-09-20T12:03:00.000Z',
        diffManifestSha256: '1'.repeat(64),
        epoch: 'epoch-1',
        generation: issue.generation,
        headSha,
        revision: issue.processedRevision,
        treeSha,
      },
      visualEvidence: [
        {
          alt: 'Fixed dashboard spacing',
          caption: 'Mock evidence: phone viewport with the corrected spacing.',
          diffManifestSha256: '1'.repeat(64),
          mediaType: 'image/png',
          path: 'artifacts/admin-issue-321/fixed.png',
          sha256: '5'.repeat(64),
          sizeBytes: 123,
          url: 'https://github.com/user-attachments/assets/11111111-1111-1111-1111-111111111111',
        },
      ],
    },
    deployment: {
      deployedSha: 'e'.repeat(40),
      disposition: 'forward',
      epoch: 'epoch-1',
      generation: issue.generation,
      mergeSha,
      receiptHash: '4'.repeat(64),
      revision: issue.processedRevision,
      sourceSha: mergeSha,
      workflowHeadSha: mergeSha,
      workflowRunAttempt: 1,
      workflowRunId: 23,
    },
    epoch: 'epoch-1',
    generation: issue.generation,
    kind: 'active',
    merge: {
      baseSha,
      candidateHeadSha: headSha,
      epoch: 'epoch-1',
      generation: issue.generation,
      mergeSha,
      mergedAt: '2026-09-20T12:05:00.000Z',
      observedAt: '2026-09-20T12:05:00.000Z',
      prNumber: 400,
      revision: issue.processedRevision,
    },
    preparedBaseSha: baseSha,
    resyncAttempts: 0,
    revision: issue.processedRevision,
  }
}

function controllerState(issue: AdminIssueRecord): AdminIssueControllerState {
  return {
    activeUid: issue.uid,
    baselineCompletedAt: issue.createdAt,
    ignoredUids: [],
    issues: { [issue.uid]: issue },
    updatedAt: issue.updatedAt,
    version: 3,
  }
}

function validationReceipt(
  issue: AdminIssueRecord,
  diff: AdminIssueDiffReceipt,
): AdminIssueValidationReceipt {
  if (issue.provenance.kind !== 'active') throw new Error('Expected active provenance')
  return {
    commands: ['test validation'],
    commandsSha256: '2'.repeat(64),
    completedAt: '2026-09-20T12:03:00.000Z',
    diffManifestSha256: diff.manifestSha256,
    epoch: issue.provenance.epoch,
    generation: issue.generation,
    headSha: diff.headSha,
    revision: issue.processedRevision,
    treeSha: diff.treeSha,
  }
}

function readyCandidateOutcome(): Parameters<typeof prepareCommittedCandidate>[3] {
  return {
    changeSummary: ['Updated the dashboard fixture.'],
    decision: 'ready_for_pr',
    iosFollowUp: { reason: '', required: false },
    pr: { body: 'Fix the dashboard fixture.', title: 'Fix fixture' },
    questions: [],
    review: { approved: true, findings: [] },
    schemaVersion: 1,
    summary: 'Updated the dashboard fixture.',
    tests: [{ command: 'test validation', result: 'passed' }],
    visualChange: { reason: 'Fixture-only test; no visible dashboard result.', required: false },
    visualEvidence: [],
  }
}

async function publicationFixture() {
  const root = mkdtempSync(join(homedir(), '.admin-issue-controller-publication-test-'))
  temporaryDirectories.push(root)
  const remotePath = join(root, 'origin.git')
  const repositoryPath = join(root, 'repository')
  execFileSync('git', ['init', '--bare', '--initial-branch=master', remotePath])
  mkdirSync(repositoryPath)
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: repositoryPath, encoding: 'utf8' }).trim()
  git('init', '--initial-branch=master')
  git('config', 'user.name', 'Admin Issue Controller Test')
  git('config', 'user.email', 'controller-test@example.invalid')
  git('remote', 'add', 'origin', remotePath)
  mkdirSync(join(repositoryPath, 'src'))
  writeFileSync(join(repositoryPath, 'src/fixture.ts'), 'export const value = 1\n')
  git('add', '--all')
  git('commit', '-m', 'Base')
  git('push', '--set-upstream', 'origin', 'master')
  const baseSha = git('rev-parse', 'HEAD')
  const branch = 'copilot/admin-todo-321-g1-publication'
  git('switch', '-c', branch)
  writeFileSync(join(repositoryPath, 'src/fixture.ts'), 'export const value = 2\n')

  const issue = record()
  issue.branch = branch
  issue.worktreePath = repositoryPath
  issue.processedRevision = 1
  issue.provenance = {
    epoch: 'epoch-publication',
    generation: issue.generation,
    kind: 'active',
    preparedBaseSha: baseSha,
    resyncAttempts: 0,
    revision: 0,
  }
  const state = controllerState(issue)
  const config = {
    repositoryPath,
    stateDirectory: join(root, 'state'),
  } as Parameters<typeof prepareCommittedCandidate>[0]
  const first = await prepareCommittedCandidate(config, state, issue, readyCandidateOutcome())
  return { baseSha, branch, config, first, git, issue, repositoryPath, root, state }
}

async function replaceCandidate(
  fixture: Awaited<ReturnType<typeof publicationFixture>>,
  value: number,
) {
  const { config, issue, repositoryPath, state } = fixture
  appendIssueInput(issue, {
    body: 'Repair the previous candidate.',
    createdAt: '2026-09-20T12:05:00.000Z',
    externalId: `repair:${issue.inputRevision + 1}`,
    source: 'ci-failure',
  })
  markIssueInputsProcessed(issue, issue.inputRevision, '2026-09-20T12:06:00.000Z')
  writeFileSync(join(repositoryPath, 'src/fixture.ts'), `export const value = ${value}\n`)
  return prepareCommittedCandidate(config, state, issue, readyCandidateOutcome())
}

describe('admin issue controller domain', () => {
  it('builds stable public issue and worker identifiers', () => {
    expect(adminIssueMarker('task-1')).toBe('<!-- admin-todo-uid:task-1 -->')
    expect(controllerReceiptMarker('task-1', 'completed')).toBe(
      '<!-- admin-issue-controller:task-1:completed -->',
    )
    expect(todoFingerprint('  Fix gap ', ' Details ')).toBe(todoFingerprint('Fix gap', 'Details'))
    expect(issueTitle('  Fix   the gap  ')).toBe('Fix the gap')
    expect(issueTitle('')).toBe('Admin To-Do item')
    expect(issueBody({ description: 'Details', summary: 'Fix gap', uid: 'task-1' })).toContain(
      '_This issue is synchronized from the dashboard Admin To-Do list._',
    )
    expect(sessionNameForIssue(321, 'task with spaces')).toBe('admin-issue-321-task-with-spaces')
    expect(branchNameForIssue(321, 2, 'Fix: Terminal Gap!')).toBe(
      'copilot/admin-todo-321-g2-fix-terminal-gap',
    )
    expect(
      neutralizeGitHubClosingReferences(
        'Fixes #321 and resolves https://github.com/SFenton/ha-sfenton-react-dash/issues/99.',
      ),
    ).toBe(
      'Tracks #321 and Tracks https://github.com/SFenton/ha-sfenton-react-dash/issues/99.',
    )
    expect(githubAutomationIssueUid(167)).toBe('github-issue-167')
    expect(
      githubAutomationIssueMarker('<!-- layout-failure-commit-abc123 -->'),
    ).toBe('layout-failure-commit-')
    expect(
      githubAutomationIssueMarker('<!-- dashboard-deployment-failure-run-10-2 -->'),
    ).toBe('dashboard-deployment-failure-run-')
    expect(githubAutomationIssueMarker('ordinary issue')).toBeUndefined()
  })

  it('parses bounded Admin To-Do image manifests without exposing the marker as issue text', () => {
    const parsed = parseAdminTodoAttachments(
      [
        'Reported on the vacuum page.',
        '<!-- admin-todo-attachments:{"version":1,"attachments":[{"id":"11111111-1111-4111-8111-111111111111","mediaType":"image/png","name":"vacuum.png","sha256":"' + 'a'.repeat(64) + '","sizeBytes":123}]} -->',
      ].join('\n\n'),
    )
    expect(parsed.description).toBe('Reported on the vacuum page.')
    expect(parsed.attachments).toEqual([
      {
        id: '11111111-1111-4111-8111-111111111111',
        mediaType: 'image/png',
        name: 'vacuum.png',
        sha256: 'a'.repeat(64),
        sizeBytes: 123,
      },
    ])
    expect(() =>
      parseAdminTodoAttachments(
        '<!-- admin-todo-attachments:{"version":1,"attachments":[]} -->',
      ),
    ).toThrow('one to four images')
  })

  it('journals image upload intent, fails closed after ambiguous interruption and reuses confirmed uploads', () => {
    const state = baselineAdminIssueState([], '2026-09-24T16:00:00.000Z')
    const uid = 'image-task-1'
    const attachment = {
      id: '11111111-1111-4111-8111-111111111111',
      localPath: '/private/input-attachments/image-task-1/11111111-1111-4111-8111-111111111111.png',
      mediaType: 'image/png' as const,
      name: 'reported.png',
      sha256: 'a'.repeat(64),
      sizeBytes: 321,
    }
    const attemptedAt = '2026-09-24T16:00:01.000Z'
    expect(reserveTodoAttachmentUpload(state, uid, attachment, attemptedAt).created).toBe(true)
    expect(() => assertAdminIssueControllerState(state)).not.toThrow()
    const afterCrash: unknown = JSON.parse(JSON.stringify(state))
    assertAdminIssueControllerState(afterCrash)
    expect(() => reserveTodoAttachmentUpload(afterCrash, uid, attachment, attemptedAt))
      .toThrow('outcome is unknown')
    const asset = 'https://github.com/user-attachments/assets/11111111-1111-1111-1111-111111111111'
    expect(confirmTodoAttachmentUpload(afterCrash, uid, attachment.id, asset).githubUrl).toBe(asset)
    expect(reserveTodoAttachmentUpload(afterCrash, uid, attachment, attemptedAt)).toMatchObject({
      created: false,
      receipt: { status: 'uploaded', githubUrl: asset },
    })
    expect(() => reserveTodoAttachmentUpload(afterCrash, uid, {
      ...attachment,
      sha256: 'b'.repeat(64),
    }, attemptedAt)).toThrow('does not match its verified manifest')
    recordTodoIntakeFailure(afterCrash, uid, 'c'.repeat(64), attemptedAt, 'upload-outcome-unknown')
    expect(afterCrash.intakeFailures?.[todoIntakeKey(uid)]).toMatchObject({
      attempts: 1,
      reason: 'upload-outcome-unknown',
    })
    const replacement = {
      ...attachment,
      id: '22222222-2222-4222-8222-222222222222',
      localPath: '/private/input-attachments/image-task-1/replacement.png',
    }
    expect(retainTodoAttachmentUploads(afterCrash, uid, new Set([replacement.id]))).toBe(true)
    expect(reserveTodoAttachmentUpload(afterCrash, uid, replacement, attemptedAt).created).toBe(true)
    expect(afterCrash.pendingUploads?.[todoIntakeKey(uid)]).toHaveLength(1)
    confirmTodoAttachmentUpload(
      afterCrash, uid, replacement.id,
      'https://github.com/user-attachments/assets/22222222-2222-2222-2222-222222222222',
    )
    clearTodoIntakeReceipts(afterCrash, uid)
    expect(afterCrash.pendingUploads?.[todoIntakeKey(uid)]).toBeUndefined()
    expect(afterCrash.intakeFailures?.[todoIntakeKey(uid)]).toBeUndefined()
    expect(() => assertAdminIssueControllerState(afterCrash)).not.toThrow()
  })

  it('retains ambiguous upload tombstones when an owner replaces and restores an image', () => {
    const state = baselineAdminIssueState([], '2026-09-24T16:00:00.000Z')
    const uid = 'image-task-2'
    const original = {
      id: '11111111-1111-4111-8111-111111111111',
      localPath: '/private/input-attachments/original.png',
      mediaType: 'image/png' as const,
      name: 'original.png',
      sha256: 'a'.repeat(64),
      sizeBytes: 321,
    }
    const startedAt = '2026-09-24T16:00:01.000Z'
    reserveTodoAttachmentUpload(state, uid, original, startedAt)
    expect(retainTodoAttachmentUploads(state, uid, new Set(['replacement']))).toBe(false)
    const replacement = { ...original, id: 'replacement', localPath: '/private/replacement.png' }
    reserveTodoAttachmentUpload(state, uid, replacement, startedAt)
    confirmTodoAttachmentUpload(
      state, uid, replacement.id,
      'https://github.com/user-attachments/assets/22222222-2222-2222-2222-222222222222',
    )
    clearTodoIntakeReceipts(state, uid)
    expect(state.pendingUploads?.[todoIntakeKey(uid)]).toMatchObject([
      { id: original.id, status: 'uploading' },
    ])
    expect(() => reserveTodoAttachmentUpload(state, uid, original, startedAt))
      .toThrow('outcome is unknown')
    expect(() => assertAdminIssueControllerState(state)).not.toThrow()
  })

  it('validates persisted input attachment receipts', () => {
    const issue = record()
    issue.inputs[0].attachments = [
      {
        githubUrl: 'https://github.com/user-attachments/assets/11111111-1111-1111-1111-111111111111',
        id: '11111111-1111-4111-8111-111111111111',
        localPath: '/tmp/admin-issue-controller/11111111-1111-4111-8111-111111111111.png',
        mediaType: 'image/png',
        name: 'vacuum.png',
        sha256: 'a'.repeat(64),
        sizeBytes: 123,
      },
    ]
    const state = baselineAdminIssueState([], '2026-09-20T12:00:00.000Z')
    state.issues[issue.uid] = issue
    expect(() => assertAdminIssueControllerState(state)).not.toThrow()
    issue.inputs[0].attachments[0].githubUrl = 'https://example.com/untrusted.png'
    expect(() => assertAdminIssueControllerState(state)).toThrow(
      'githubUrl is invalid',
    )
    expect(
      formatSubmittedImageMarkdown(
        'Vacuum ](https://example.com) <script>\nmap',
        'https://github.com/user-attachments/assets/11111111-1111-1111-1111-111111111111',
      ),
    ).toBe(
      '![Vacuum \\](https://example.com) script map](https://github.com/user-attachments/assets/11111111-1111-1111-1111-111111111111)',
    )
  })

  it('binds GitHub media findings to verified attachments without trusting unrecorded files', () => {
    const issue = record()
    const attachment = {
      githubUrl: 'https://github.com/user-attachments/assets/11111111-1111-1111-1111-111111111111',
      id: '11111111-1111-4111-8111-111111111111',
      localPath: '/tmp/admin-issue-controller/11111111-1111-4111-8111-111111111111.png',
      mediaType: 'image/png' as const,
      name: 'Image',
      sha256: 'a'.repeat(64),
      sizeBytes: 123,
    }
    issue.inputs[0].source = 'issue-comment'
    issue.inputs[0].attachments = [attachment]
    issue.inputs[0].bodySha256 = 'b'.repeat(64)
    issue.inputs[0].sourceKey = 'comment:123'
    issue.inputs[0].sourceUpdatedAt = '2026-09-20T12:00:00.000Z'
    issue.inputs[0].mediaFindings = [{
      attachmentId: attachment.id,
      githubUrl: attachment.githubUrl,
      id: 'c'.repeat(32),
      label: 'Image',
      mediaType: attachment.mediaType,
      occurrence: 0,
      placement: 'image',
      sha256: attachment.sha256,
      sizeBytes: attachment.sizeBytes,
      status: 'attached',
    }]
    const state = controllerState(issue)
    expect(() => assertAdminIssueControllerState(state)).not.toThrow()
    issue.inputs[0].mediaFindings[0].attachmentId = 'another-file'
    expect(() => assertAdminIssueControllerState(state)).toThrow(
      'does not match a verified input attachment',
    )
    issue.inputs[0].mediaFindings[0].attachmentId = attachment.id
    issue.inputs[0].mediaFindings.push({
      ...issue.inputs[0].mediaFindings[0],
      id: 'd'.repeat(32),
    })
    expect(() => assertAdminIssueControllerState(state)).toThrow('duplicate references')
    issue.inputs[0].mediaFindings.pop()
    delete issue.inputs[0].mediaFindings[0].githubUrl
    expect(() => assertAdminIssueControllerState(state)).toThrow(
      'githubUrl is required for attached media',
    )
    issue.inputs[0].mediaFindings[0].githubUrl = attachment.githubUrl
    issue.inputs[0].attachments[0].id = '../../.env'
    expect(() => assertAdminIssueControllerState(state)).toThrow('.id is invalid')
  })

  it('replays the exact HTML screenshot into a new unprocessed, verified native attachment', async () => {
    const root = mkdtempSync(join(homedir(), '.admin-issue-media-replay-test-'))
    temporaryDirectories.push(root)
    const repository = 'SFenton/ha-sfenton-react-dash'
    const githubUrl = 'https://github.com/user-attachments/assets/11111111-1111-1111-1111-111111111111'
    const body = `<img width="3651" height="1822" alt="Image" src="${githubUrl}" />\n\nCaptured on a fullscreen 4k desktop.`
    const pngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WlO89sAAAAASUVORK5CYII=',
      'base64',
    )
    const config = { repository, repositoryPath: root, stateDirectory: join(root, 'state') }
    const issue = record()
    issue.issueNumber = 225
    issue.issueUrl = 'https://github.com/SFenton/ha-sfenton-react-dash/issues/225'
    const sourceKey = 'comment:5802431887'
    const commentAt = '2026-09-23T20:31:01.000Z'
    appendIssueInput(issue, {
      body,
      createdAt: commentAt,
      externalId: sourceKey,
      source: 'issue-comment',
    })
    markIssueInputsProcessed(issue, issue.inputRevision, '2026-09-23T20:55:26.000Z')
    issue.commentCursor = 5802431887
    issue.phase = 'paused'
    issue.pr = { number: 228, url: 'https://github.com/SFenton/ha-sfenton-react-dash/pull/228' }
    issue.receipts.manuallyClosedAt = '2026-09-23T21:13:30.000Z'
    const references = discoverEmbeddedGitHubMedia(body, repository)
    expect(mediaInputRequired(issue, sourceKey, body, references)).toBe(true)

    const fetcher: typeof fetch = async (_url, init) => {
      expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test-token')
      return new Response(new Uint8Array(pngBytes), {
        headers: { 'content-type': 'image/png' },
        status: 200,
      })
    }
    const media = await prepareGitHubMediaInput(
      config,
      issue,
      sourceKey,
      commentAt,
      body,
      { fetcher, token: 'test-token' },
    )
    expect(media.mediaFindings).toMatchObject([
      { githubUrl, placement: 'image', status: 'attached', mediaType: 'image/png' },
    ])
    expect(media.attachments).toHaveLength(1)
    expect(statSync(media.attachments?.[0].localPath ?? '').mode & 0o777).toBe(0o600)

    const comments = [
      {
        author_association: 'OWNER',
        body,
        created_at: commentAt,
        id: 5802431887,
        updated_at: commentAt,
        user: { id: 42, login: 'SFenton' },
      },
      {
        author_association: 'COLLABORATOR',
        body: `<img src="${githubUrl}">`,
        created_at: commentAt,
        id: 5802431888,
        user: { id: 43, login: 'visitor' },
      },
      {
        author_association: 'OWNER',
        body: `<!-- admin-issue-controller -->\n<img src="${githubUrl}">`,
        created_at: commentAt,
        id: 5802431889,
        user: { id: 42, login: 'SFenton' },
      },
    ]
    const reopenedIssue = {
      author_association: 'OWNER',
      body: null,
      created_at: commentAt,
      html_url: issue.issueUrl,
      number: 225,
      state: 'open' as const,
      title: issue.title,
      updated_at: '2026-09-23T21:20:00.000Z',
      user: { id: 42, login: 'SFenton' },
    }
    const prepared = await prepareReopenedMedia(
      { ...config, ownerId: 42, ownerLogin: 'SFenton' } as Parameters<typeof prepareReopenedMedia>[0],
      issue,
      reopenedIssue,
      comments,
      { fetcher, token: 'test-token' },
    )
    expect(prepared.map((source) => source.key)).toEqual([sourceKey])
    beginAdminIssueGeneration(issue, '2026-09-23T21:20:00.000Z')
    queueReopenedMediaInputs(issue, reopenedIssue, comments, prepared)
    expect(issue.phase).toBe('queued')
    expect(issue.generation).toBe(2)
    expect(issue.pr).toBeUndefined()
    expect(issue.receipts.manuallyClosedAt).toBeUndefined()
    expect(issue.commentCursor).toBe(5802431889)
    expect(pendingIssueInputs(issue).map((input) => input.revision)).toEqual([3, 4])
    expect(pendingIssueInputs(issue)[1].attachments?.[0].sha256).toMatch(/^[a-f0-9]{64}$/)
    expect(mediaInputRequired(issue, sourceKey, body, references)).toBe(false)
    expect(mediaInputRequired(issue, sourceKey, `${body}\nUpdated`, references)).toBe(true)
    expect(() => assertAdminIssueControllerState(controllerState(issue))).not.toThrow()

    issue.worktreePath = join(root, 'worktree')
    mkdirSync(issue.worktreePath)
    materializeWorkerInputAttachments(config, issue)
    const materialized = resolve(
      issue.worktreePath,
      `artifacts/admin-issue-${issue.issueNumber}/reported/input-4-${media.attachments?.[0].id}.png`,
    )
    expect(statSync(materialized).mode & 0o777).toBe(0o400)
    expect(readFileSync(materialized)).toEqual(pngBytes)
    expect(workerMediaAttachmentArgs(issue)).toEqual(['--attachment', materialized])
    const nativeMedia = workerMediaContentBlocks(issue)
    expect(nativeMedia).toEqual([{
      type: 'image',
      source: { type: 'base64', media_type: 'image/png', data: pngBytes.toString('base64') },
    }])
    expect(JSON.parse(buildWorkerStdin('prompt text', nativeMedia))).toEqual({
      type: 'user',
      message: {
        role: 'user',
        content: [{ type: 'text', text: 'prompt text' }, ...nativeMedia],
      },
    })
    expect(buildWorkerPrompt(issue)).toContain('Submitted media (also attached directly')
    expect(workerInputAttachments(issue)).toHaveLength(1)

    const outside = join(root, 'outside.png')
    writeFileSync(outside, pngBytes)
    const tampered = structuredClone(issue)
    const replay = tampered.inputs.at(-1)
    if (!replay?.attachments?.[0]) throw new Error('Expected replay attachment')
    replay.attachments[0].localPath = outside
    expect(() => materializeWorkerInputAttachments(config, tampered)).toThrow(
      'escaped the private attachment directory',
    )

    const outsideDirectory = join(root, 'outside-directory')
    mkdirSync(outsideDirectory)
    const symlinked = structuredClone(issue)
    symlinked.worktreePath = join(root, 'symlinked-worktree')
    mkdirSync(symlinked.worktreePath)
    symlinkSync(outsideDirectory, join(symlinked.worktreePath, 'artifacts'))
    expect(() => materializeWorkerInputAttachments(config, symlinked)).toThrow(
      'not a real directory',
    )
    expect(existsSync(join(outsideDirectory, 'admin-issue-225'))).toBe(false)
  })

  it('notices newly embedded issue-body media and a later removal without replaying known images', () => {
    const issue = record()
    const repository = 'SFenton/ha-sfenton-react-dash'
    const url = 'https://github.com/user-attachments/assets/11111111-1111-1111-1111-111111111111'
    const withImage = `Full issue report\n\n![Image](${url})`
    const first = issueBodyMediaPlan(issue, issue.issueNumber, withImage, repository)
    expect(first.needsInput).toBe(true)
    expect(first.newReferences).toHaveLength(1)
    issue.inputs[0].attachments = [{
      githubUrl: url,
      id: '11111111-1111-4111-8111-111111111111',
      localPath: '/tmp/controller/input-attachments/image.png',
      mediaType: 'image/png',
      name: 'Image',
      sha256: 'a'.repeat(64),
      sizeBytes: 123,
    }]
    const known = issueBodyMediaPlan(issue, issue.issueNumber, withImage, repository)
    expect(known.needsInput).toBe(false)
    issue.issueBodySha256 = known.bodySha256
    expect(issueBodyMediaPlan(issue, issue.issueNumber, withImage, repository).needsInput).toBe(false)
    issue.inputs.push({
      body: withImage,
      createdAt: '2026-09-23T21:00:00.000Z',
      externalId: 'issue-body:321:first',
      mediaFindings: [{
        id: 'b'.repeat(32),
        label: 'Image',
        occurrence: 0,
        placement: 'image',
        reason: 'Initial input predates media handling',
        status: 'unsupported',
      }],
      revision: 2,
      source: 'issue-body',
      sourceKey: 'issue:321',
    })
    const removed = issueBodyMediaPlan(issue, issue.issueNumber, 'Image removed', repository)
    expect(removed.needsInput).toBe(true)
    expect(removed.newReferences).toEqual([])
    issue.inputs.push({
      body: 'Image removed',
      createdAt: '2026-09-23T21:02:00.000Z',
      externalId: mediaSourceExternalId('issue', 321, '2026-09-23T21:02:00.000Z', 'Image removed'),
      mediaFindings: [],
      revision: 3,
      source: 'issue-body',
      sourceKey: 'issue:321',
    })
    issue.issueBodySha256 = removed.bodySha256
    const restored = issueBodyMediaPlan(issue, issue.issueNumber, withImage, repository)
    expect(restored.needsInput).toBe(true)
    expect(restored.newReferences).toHaveLength(1)
    expect(mediaSourceExternalId('issue', 321, '2026-09-23T21:00:00.000Z', withImage))
      .not.toBe(mediaSourceExternalId('issue', 321, '2026-09-23T21:04:00.000Z', withImage))
  })

  it('treats a later owner-comment edit or reversion as a new idempotent input', () => {
    const issue = record()
    const sourceKey = 'comment:123'
    const first = 'Original owner note'
    const second = 'Corrected owner note'
    const at = '2026-09-23T21:00:00.000Z'
    const firstId = mediaSourceExternalId('comment', 123, at, first)
    appendIssueInput(issue, {
      body: first,
      bodySha256: createHash('sha256').update(first).digest('hex'),
      createdAt: at,
      externalId: firstId,
      mediaFindings: [],
      source: 'issue-comment',
      sourceKey,
      sourceUpdatedAt: at,
    })
    expect(mediaInputRequired(issue, sourceKey, first, [])).toBe(false)
    expect(mediaInputRequired(issue, sourceKey, second, [])).toBe(true)
    const secondAt = '2026-09-23T21:02:00.000Z'
    const secondId = mediaSourceExternalId('comment', 123, secondAt, second)
    expect(secondId).not.toBe(firstId)
    appendIssueInput(issue, {
      body: second,
      bodySha256: createHash('sha256').update(second).digest('hex'),
      createdAt: secondAt,
      externalId: secondId,
      mediaFindings: [],
      source: 'issue-comment',
      sourceKey,
      sourceUpdatedAt: secondAt,
    })
    expect(mediaInputRequired(issue, sourceKey, first, [])).toBe(true)
    expect(mediaSourceExternalId('comment', 123, '2026-09-23T21:04:00.000Z', first))
      .not.toBe(firstId)
  })

  it('reports unsupported embedded media instead of silently authorizing a result', async () => {
    const issue = record()
    const body = '<img src="http://127.0.0.1:8123/api/camera">'
    const config = {
      repository: 'SFenton/ha-sfenton-react-dash',
      repositoryPath: '/tmp',
      stateDirectory: '/tmp',
    }
    const media = await prepareGitHubMediaInput(
      config,
      issue,
      'comment:99',
      '2026-09-23T21:00:00.000Z',
      body,
    )
    expect(media.attachments).toBeUndefined()
    expect(media.mediaFindings).toMatchObject([
      { placement: 'image', status: 'unsupported' },
    ])
    appendIssueInput(issue, {
      ...media,
      body,
      createdAt: '2026-09-23T21:00:00.000Z',
      externalId: 'comment:99:v3:test',
      source: 'issue-comment',
    })
    expect(unreviewableIssueMedia(issue)).toHaveLength(1)
    expect(buildWorkerPrompt(issue)).toContain('Media the controller could not make available')
    expect(() => assertAdminIssueControllerState(controllerState(issue))).not.toThrow()
  })

  it('preserves duplicate media contexts but downloads a GitHub asset once per input', async () => {
    const root = mkdtempSync(join(homedir(), '.admin-issue-media-dedup-test-'))
    temporaryDirectories.push(root)
    const issue = record()
    const githubUrl = 'https://github.com/user-attachments/assets/11111111-1111-1111-1111-111111111111'
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WlO89sAAAAASUVORK5CYII=',
      'base64',
    )
    let downloads = 0
    const fetcher: typeof fetch = async () => {
      downloads += 1
      return new Response(new Uint8Array(png), {
        headers: { 'content-type': 'image/png' },
      })
    }
    const config = {
      repository: 'SFenton/ha-sfenton-react-dash',
      repositoryPath: root,
      stateDirectory: join(root, 'state'),
    }
    const body = `![First](${githubUrl})\n\n<img alt="Second" src="${githubUrl}">`
    const media = await prepareGitHubMediaInput(config, issue, 'comment:100',
      '2026-09-23T20:31:01.000Z', body, { fetcher, token: 'test-token' })
    expect(downloads).toBe(1)
    expect(media.attachments).toHaveLength(1)
    expect(media.mediaFindings).toHaveLength(2)
    expect(media.mediaFindings.map((finding) => finding.label)).toEqual(['First', 'Second'])
    expect(media.mediaFindings.map((finding) => finding.attachmentId))
      .toEqual([media.attachments?.[0].id, media.attachments?.[0].id])
    appendIssueInput(issue, {
      ...media,
      body,
      createdAt: '2026-09-23T20:31:01.000Z',
      externalId: 'comment:100:v3:dedup',
      source: 'issue-comment',
    })
    expect(() => assertAdminIssueControllerState(controllerState(issue))).not.toThrow()

    const excessive = Array.from({ length: 9 }, (_, index) =>
      `![Image](https://github.com/user-attachments/assets/${String(index).padStart(8, '0')}-1111-1111-1111-111111111111)`)
      .join('\n\n')
    await expect(prepareGitHubMediaInput(config, issue, 'comment:101',
      '2026-09-23T20:32:00.000Z', excessive, { fetcher, token: 'test-token' }))
      .rejects.toThrow('more than eight')
  })

  it('preserves a paused published candidate if its worktree or remote changed before replay', () => {
    const issue = record()
    authorizeRecord(issue)
    issue.phase = 'paused'
    issue.branch = 'copilot/admin-todo-321-g1-map'
    if (issue.provenance.kind !== 'active' || !issue.provenance.candidate) {
      throw new Error('Expected paused active candidate')
    }
    const candidate = issue.provenance.candidate
    candidate.pushAttempted = true
    candidate.publishedHeadSha = candidate.headSha
    const snapshot = {
      branch: issue.branch,
      gitOperations: [],
      headSha: candidate.headSha,
      status: '',
      treeSha: candidate.treeSha,
    }
    expect(() => assertPausedCandidateUnchanged(issue, snapshot, candidate.headSha)).not.toThrow()
    expect(() => assertPausedCandidateUnchanged(issue, snapshot, undefined)).toThrow(
      'remote branch changed',
    )
    expect(() => assertPausedCandidateUnchanged(issue, { ...snapshot, status: 'dirty' }, candidate.headSha))
      .toThrow('worktree changed')
  })

  it('deduplicates inputs and advances revisions monotonically', () => {
    const issue = record()
    expect(
      appendIssueInput(issue, {
        body: 'Use the existing spacing token.',
        createdAt: '2026-09-20T12:01:00.000Z',
        externalId: 'comment:9',
        source: 'issue-comment',
      }),
    ).toBe(true)
    expect(
      appendIssueInput(issue, {
        body: 'duplicate delivery',
        createdAt: '2026-09-20T12:02:00.000Z',
        externalId: 'comment:9',
        source: 'issue-comment',
      }),
    ).toBe(false)
    expect(issue.inputRevision).toBe(2)
    expect(pendingIssueInputs(issue).map((input) => input.revision)).toEqual([1, 2])

    markIssueInputsProcessed(issue, 2, '2026-09-20T12:03:00.000Z')
    expect(pendingIssueInputs(issue)).toEqual([])
    expect(issue.inputs.every((input) => input.processedAt)).toBe(true)
    expect(() => markIssueInputsProcessed(issue, 1, '2026-09-20T12:04:00.000Z')).toThrow(
      'cannot move backwards',
    )
  })

  it('baselines existing UIDs and starts clean recovery generations', () => {
    expect(
      baselineAdminIssueState(
        [' existing-2 ', 'existing-1', 'existing-2', ''],
        '2026-09-20T12:00:00.000Z',
      ),
    ).toEqual({
      baselineCompletedAt: '2026-09-20T12:00:00.000Z',
      ignoredUids: ['existing-1', 'existing-2'],
      issues: {},
      updatedAt: '2026-09-20T12:00:00.000Z',
      version: 3,
    })

    const issue = record()
    issue.branch = 'copilot/admin-todo-321-g1-fix'
    issue.worktreePath = '/tmp/worktree'
    authorizeRecord(issue)
    issue.lastOutcome = parseWorkerOutcome(
      JSON.stringify({
        decision: 'blocked',
        iosFollowUp: { reason: '', required: false },
        questions: [],
        reason: 'Blocked.',
        schemaVersion: 1,
        summary: 'Blocked.',
      }),
    )
    issue.repairAttempts = 2
    issue.receipts.awaitingIosVerificationAt = '2026-09-20T12:01:00.000Z'
    issue.receipts.checksPassedAt = '2026-09-20T12:01:00.000Z'
    issue.receipts.deployedAt = '2026-09-20T12:01:00.000Z'
    issue.receipts.layoutIncidentCoverageSha256 = 'a'.repeat(64)
    issue.receipts.layoutValidatedAt = '2026-09-20T12:01:00.000Z'
    const sessionName = issue.sessionName

    beginAdminIssueGeneration(issue, '2026-09-20T12:02:00.000Z')

    expect(issue).toMatchObject({
      branch: undefined,
      generation: 2,
      phase: 'queued',
      pr: undefined,
      provenance: { kind: 'none' },
      repairAttempts: 0,
      sessionName,
      updatedAt: '2026-09-20T12:02:00.000Z',
      worktreePath: undefined,
    })
    expect(issue.receipts.awaitingIosVerificationAt).toBeUndefined()
    expect(issue.receipts.checksPassedAt).toBeUndefined()
    expect(issue.receipts.deployedAt).toBeUndefined()
    expect(issue.receipts.layoutIncidentCoverageSha256).toBeUndefined()
    expect(issue.receipts.layoutValidatedAt).toBeUndefined()
  })

  it('migrates version-1 state without granting legacy provenance', () => {
    const active = record()
    const legacyRecord = JSON.parse(JSON.stringify(active)) as Record<string, unknown>
    delete legacyRecord.provenance
    const legacyState = {
      activeUid: active.uid,
      baselineCompletedAt: active.createdAt,
      ignoredUids: [],
      issues: {
        [active.uid]: {
          ...legacyRecord,
          baseSha: 'a'.repeat(40),
          phase: 'pull-request',
          pr: {
            headSha: 'b'.repeat(40),
            mergeSha: 'c'.repeat(40),
            number: 400,
            url: 'https://github.com/SFenton/ha-sfenton-react-dash/pull/400',
          },
          receipts: {
            checksPassedAt: '2026-09-20T12:04:00.000Z',
            validatedAt: '2026-09-20T12:03:00.000Z',
          },
        },
      },
      updatedAt: active.updatedAt,
      version: 1,
    }
    const migratedAt = '2026-09-21T12:00:00.000Z'
    const migrated = migrateAdminIssueControllerState(legacyState, migratedAt)
    expect(migrated.version).toBe(3)
    expect(migrated.issues[active.uid].pr).toEqual({
      number: 400,
      url: 'https://github.com/SFenton/ha-sfenton-react-dash/pull/400',
    })
    expect(migrated.issues[active.uid].provenance).toEqual({
      kind: 'legacy-untrusted',
      migratedAt,
      observedBaseSha: 'a'.repeat(40),
      observedHeadSha: 'b'.repeat(40),
      observedMergeSha: 'c'.repeat(40),
      reason: 'v1-missing-exact-provenance',
    })
    expect(() => assertCandidateAuthorized(migrated.issues[active.uid])).toThrow(
      'active provenance',
    )
    expect(() => assertAdminIssueControllerState(migrated)).not.toThrow()
  })

  it('backs up version-1 state before its one-way migration', () => {
    const stateDirectory = mkdtempSync(join(homedir(), '.admin-issue-controller-state-test-'))
    temporaryDirectories.push(stateDirectory)
    const pristine = record()
    const legacyRecord = JSON.parse(JSON.stringify(pristine)) as Record<string, unknown>
    delete legacyRecord.provenance
    writeFileSync(
      join(stateDirectory, 'state.json'),
      JSON.stringify({
        baselineCompletedAt: pristine.createdAt,
        ignoredUids: [],
        issues: { [pristine.uid]: legacyRecord },
        updatedAt: pristine.updatedAt,
        version: 1,
      }),
      { mode: 0o600 },
    )
    const config = {
      stateDirectory,
    } as Parameters<typeof loadAdminIssueControllerState>[0]
    expect(() => loadAdminIssueControllerState(config)).toThrow('requires a locked run')
    const migrated = loadAdminIssueControllerState(config, true)
    expect(migrated.version).toBe(3)
    expect(migrated.issues[pristine.uid].provenance).toEqual({ kind: 'none' })
    const backups = readdirSync(stateDirectory).filter((entry) =>
      entry.startsWith('state.v1-backup-'),
    )
    expect(backups).toHaveLength(1)
    expect(statSync(join(stateDirectory, backups[0])).mode & 0o777).toBe(0o600)
    expect(JSON.parse(readFileSync(join(stateDirectory, 'state.json'), 'utf8')).version).toBe(3)
  })

  it('backs up v2 and retains a paused published PR and exact provenance on migration', () => {
    const stateDirectory = mkdtempSync(join(homedir(), '.admin-issue-controller-v2-media-test-'))
    temporaryDirectories.push(stateDirectory)
    const issue = record()
    authorizeRecord(issue)
    if (issue.provenance.kind !== 'active' || !issue.provenance.candidate) {
      throw new Error('Expected active candidate')
    }
    issue.phase = 'paused'
    issue.pr = {
      number: 228,
      url: 'https://github.com/SFenton/ha-sfenton-react-dash/pull/228',
    }
    issue.receipts.manuallyClosedAt = '2026-09-23T21:13:30.000Z'
    issue.provenance.candidate.pushAttempted = true
    issue.provenance.candidate.publishedHeadSha = issue.provenance.candidate.headSha
    issue.provenance.candidate.checks = undefined
    issue.provenance.merge = undefined
    issue.provenance.deployment = undefined
    const legacyV2 = { ...controllerState(issue), version: 2 }
    writeFileSync(join(stateDirectory, 'state.json'), JSON.stringify(legacyV2), { mode: 0o600 })
    const config = {
      stateDirectory,
    } as Parameters<typeof loadAdminIssueControllerState>[0]
    expect(() => loadAdminIssueControllerState(config)).toThrow('requires a locked run')
    const migrated = loadAdminIssueControllerState(config, true)
    expect(migrated.version).toBe(3)
    expect(migrated.activeUid).toBe(issue.uid)
    expect(migrated.issues[issue.uid]).toEqual(issue)
    expect(migrated.issues[issue.uid].phase).toBe('paused')
    const backups = readdirSync(stateDirectory).filter((entry) =>
      entry.startsWith('state.v2-backup-'),
    )
    expect(backups).toHaveLength(1)
    expect(statSync(join(stateDirectory, backups[0])).mode & 0o777).toBe(0o600)
    expect(JSON.parse(readFileSync(join(stateDirectory, backups[0]), 'utf8')).version).toBe(2)
    expect(JSON.parse(readFileSync(join(stateDirectory, 'state.json'), 'utf8')).version).toBe(3)
    expect(() => loadAdminIssueControllerState(config, true)).not.toThrow()
    expect(readdirSync(stateDirectory).filter((entry) =>
      entry.startsWith('state.v2-backup-'))).toHaveLength(1)
  })

  it('binds candidate, checks, merge, and deployment to one exact identity', () => {
    const issue = record()
    authorizeRecord(issue)
    expect(() => assertCandidateAuthorized(issue, true)).not.toThrow()
    expect(() => assertFinalizationAuthorized(issue)).not.toThrow()
    if (issue.provenance.kind !== 'active' || !issue.provenance.candidate?.checks) {
      throw new Error('Expected authorized record')
    }
    issue.provenance.candidate.checks.headSha = 'f'.repeat(40)
    expect(() => assertCandidateAuthorized(issue, true)).toThrow(
      'Checks head does not match candidate',
    )
    issue.provenance.candidate.checks.headSha = issue.provenance.candidate.headSha
    if (!issue.provenance.deployment) throw new Error('Expected deployment')
    issue.provenance.deployment.sourceSha = 'f'.repeat(40)
    expect(() => assertFinalizationAuthorized(issue)).toThrow(
      'Deployment source does not match merge',
    )
  })

  it('authorizes a separately verified descendant deployment binding', () => {
    const issue = record()
    authorizeRecord(issue)
    if (issue.provenance.kind !== 'active' || !issue.provenance.deployment) {
      throw new Error('Expected deployment')
    }
    issue.provenance.deployment = {
      ...issue.provenance.deployment,
      coverage: 'descendant',
      coverageVerifiedAt: '2026-09-20T12:06:00.000Z',
      deployedSha: 'f'.repeat(40),
      sourceSha: 'e'.repeat(40),
      workflowHeadSha: 'e'.repeat(40),
    }
    expect(() => assertAdminIssueControllerState(controllerState(issue))).not.toThrow()
    expect(() => assertFinalizationAuthorized(issue)).not.toThrow()

    issue.provenance.deployment.sourceSha = 'a'.repeat(40)
    expect(() => assertFinalizationAuthorized(issue)).toThrow(
      'Descendant deployment source does not match workflow head',
    )
  })

  it('authorizes exact post-merge layout validation without a dashboard deployment', () => {
    const issue = record()
    authorizeRecord(issue)
    issue.automationKind = 'layout'
    issue.origin = 'github-automation'
    if (issue.provenance.kind !== 'active' || !issue.provenance.merge) {
      throw new Error('Expected merge provenance')
    }
    delete issue.provenance.deployment
    issue.provenance.layoutValidation = {
      conclusion: 'success',
      epoch: issue.provenance.epoch,
      generation: issue.generation,
      mergeSha: issue.provenance.merge.mergeSha,
      observedAt: '2026-09-20T12:06:00.000Z',
      revision: issue.processedRevision,
      workflowHeadSha: issue.provenance.merge.mergeSha,
      workflowRunAttempt: 1,
      workflowRunId: 24,
      workflowUrl: 'https://github.com/SFenton/ha-sfenton-react-dash/actions/runs/24',
    }
    expect(() => assertAdminIssueControllerState(controllerState(issue))).not.toThrow()
    expect(() => assertLayoutFinalizationAuthorized(issue)).not.toThrow()
    expect(() => assertFinalizationAuthorized(issue)).toThrow(
      'Issue does not have a verified deployment',
    )

    issue.provenance.layoutValidation.workflowHeadSha = 'f'.repeat(40)
    expect(() => assertLayoutFinalizationAuthorized(issue)).toThrow(
      'Layout validation workflow head does not match merge',
    )
  })

  it('accepts replay layout bindings only with a valid replay base and event', () => {
    const issue = record()
    authorizeRecord(issue)
    issue.automationKind = 'layout'
    issue.origin = 'github-automation'
    if (issue.provenance.kind !== 'active' || !issue.provenance.merge) {
      throw new Error('Expected merge provenance')
    }
    delete issue.provenance.deployment
    issue.provenance.layoutValidation = {
      conclusion: 'success',
      epoch: issue.provenance.epoch,
      generation: issue.generation,
      mergeSha: issue.provenance.merge.mergeSha,
      observedAt: '2026-10-04T12:00:00.000Z',
      replayBaseSha: 'e'.repeat(40),
      revision: issue.processedRevision,
      workflowEvent: 'workflow_dispatch',
      workflowHeadSha: 'f'.repeat(40),
      workflowRunAttempt: 1,
      workflowRunId: 24,
      workflowUrl: 'https://github.com/SFenton/ha-sfenton-react-dash/actions/runs/24',
    }
    expect(() => assertAdminIssueControllerState(controllerState(issue))).not.toThrow()
    expect(() => assertLayoutFinalizationAuthorized(issue)).not.toThrow()

    const missingBase = structuredClone(issue)
    if (missingBase.provenance.kind === 'active') {
      delete missingBase.provenance.layoutValidation?.replayBaseSha
    }
    expect(() => assertAdminIssueControllerState(controllerState(missingBase)))
      .toThrow('replayBaseSha')

    const badEvent = structuredClone(issue)
    if (badEvent.provenance.kind === 'active' && badEvent.provenance.layoutValidation) {
      badEvent.provenance.layoutValidation.workflowEvent = 'schedule' as 'push'
    }
    expect(() => assertAdminIssueControllerState(controllerState(badEvent)))
      .toThrow('workflowEvent')
  })

  it('accepts only non-controller comments from the pinned repository owner', () => {
    const trusted = {
      author_association: 'OWNER',
      body: 'Use the compact option.',
      created_at: '2026-09-20T12:00:00Z',
      id: 9,
      user: { id: 3988463, login: 'SFenton' },
    }
    expect(isTrustedIssueComment(trusted, 3988463, 'SFenton')).toBe(true)
    expect(isTrustedIssueComment({ ...trusted, author_association: 'MEMBER' }, 3988463, 'SFenton')).toBe(false)
    expect(isTrustedIssueComment({ ...trusted, user: { id: 1, login: 'SFenton' } }, 3988463, 'SFenton')).toBe(false)
    expect(
      isTrustedIssueComment(
        { ...trusted, body: `${CONTROLLER_COMMENT_MARKER}\nAutomated update` },
        3988463,
        'SFenton',
      ),
    ).toBe(false)
    expect(
      isTrustedIssueComment(
        { ...trusted, body: controllerReceiptMarker('task-1', 'todo-update') },
        3988463,
        'SFenton',
      ),
    ).toBe(false)
  })

  it('strictly parses question, blocked, and release-ready worker outcomes', () => {
    const questions = parseWorkerOutcome(
      JSON.stringify({
        decision: 'needs_input',
        iosFollowUp: { reason: '', required: false },
        questions: [
          {
            options: ['Keep current density', 'Increase all page spacing'],
            question: 'Should the change remain scoped to terminal spacing?',
            recommendation: 'Keep current density',
          },
        ],
        schemaVersion: 1,
        summary: 'One product choice remains.',
      }),
    )
    expect(questions.decision).toBe('needs_input')

    const blocked = parseWorkerOutcome(
      JSON.stringify({
        decision: 'blocked',
        iosFollowUp: { reason: 'Needs a physical device.', required: true },
        questions: [],
        reason: 'The behavior cannot be reproduced in the available environment.',
        schemaVersion: 1,
        summary: 'Physical verification is unavailable.',
      }),
    )
    expect(blocked.decision).toBe('blocked')

    const resolved = parseWorkerOutcome(
      JSON.stringify({
        decision: 'resolved_without_pr',
        iosFollowUp: { reason: 'An iPhone was involved.', required: true },
        issueTitle: 'Keep clean-water tasks guarded in Home Assistant',
        questions: [],
        resolution: 'The guarded automation remains enabled and verified.',
        resolutionType: 'home_assistant',
        schemaVersion: 1,
        summary: 'Home Assistant owns the complete fix.',
        verification: ['The automation trace reached the guarded branch.'],
        visualEvidence: [],
      }),
    )
    expect(resolved).toMatchObject({
      decision: 'resolved_without_pr',
      issueTitle: 'Keep clean-water tasks guarded in Home Assistant',
      resolutionType: 'home_assistant',
    })

    const ready = parseWorkerOutcome(
      JSON.stringify({
        changeSummary: ['Aligned terminal spacing with the dock-to-navigation gap.'],
        decision: 'ready_for_pr',
        iosFollowUp: { reason: '', required: false },
        pr: { body: 'Fixes the terminal gap.', title: 'Fix terminal page spacing' },
        questions: [],
        review: { approved: true, findings: [] },
        schemaVersion: 1,
        summary: 'The spacing is now consistent.',
        tests: [{ command: 'npx playwright test e2e/feedback-regressions.spec.ts', result: 'passed' }],
        visualChange: { reason: 'The spacing correction is visible.', required: true },
        visualEvidence: [
          {
            alt: 'Phone page with matching bottom gaps',
            caption: 'Mock evidence: 393 by 852 phone viewport.',
            path: 'artifacts/admin-issue-321/fixed-phone.png',
          },
        ],
      }),
    )
    expect(ready).toMatchObject({
      changeSummary: ['Aligned terminal spacing with the dock-to-navigation gap.'],
      decision: 'ready_for_pr',
      visualChange: { required: true },
      visualEvidence: [
        {
          path: 'artifacts/admin-issue-321/fixed-phone.png',
        },
      ],
    })

    expect(() =>
      parseWorkerOutcome(
        JSON.stringify({
          changeSummary: ['Changed CSS.'],
          decision: 'ready_for_pr',
          iosFollowUp: { reason: '', required: false },
          pr: { body: 'Body', title: 'Title' },
          questions: [],
          review: { approved: false, findings: ['Regression risk remains.'] },
          schemaVersion: 1,
          summary: 'Not ready.',
          tests: [{ command: 'npm test', result: 'passed' }],
        }),
      ),
    ).toThrow('review must approve')
    expect(() =>
      parseWorkerOutcome(
        JSON.stringify({
          changeSummary: ['Changed CSS.'],
          decision: 'ready_for_pr',
          iosFollowUp: { reason: '', required: false },
          pr: { body: 'Body', title: 'Title' },
          questions: [],
          review: { approved: true, findings: [] },
          schemaVersion: 1,
          summary: 'Tests still fail.',
          tests: [{ command: 'npm test', result: 'failed' }],
        }),
      ),
    ).toThrow('result must be passed')
    expect(() =>
      parseWorkerOutcome(
        JSON.stringify({
          changeSummary: ['Changed CSS.'],
          decision: 'ready_for_pr',
          iosFollowUp: { reason: '', required: false },
          pr: { body: 'Body', title: 'Title' },
          questions: [],
          review: { approved: true, findings: [] },
          schemaVersion: 1,
          summary: 'Ready.',
          tests: [{ command: 'npm test', result: 'passed' }],
          visualEvidence: [
            {
              alt: 'Unsafe image',
              caption: 'Mock evidence: unsafe path.',
              path: '../fixed.png',
            },
          ],
        }),
      ),
    ).toThrow('must be an image below')
  })

  it('formats idempotent issue comments with decision and release evidence', () => {
    const issue = record()
    const questionOutcome = parseWorkerOutcome(
      JSON.stringify({
        decision: 'needs_input',
        iosFollowUp: { reason: '', required: false },
        questions: [
          {
            options: ['A', 'B'],
            question: 'Choose a layout.',
            recommendation: 'A',
          },
        ],
        schemaVersion: 1,
        summary: 'A layout choice is needed.',
      }),
    )
    if (questionOutcome.decision !== 'needs_input') throw new Error('Expected needs_input')
    expect(
      formatQuestionsComment(issue.uid, issue.inputRevision, questionOutcome),
    ).toContain('Reply in a new comment')

    const blockedOutcome = parseWorkerOutcome(
      JSON.stringify({
        decision: 'blocked',
        iosFollowUp: { reason: '', required: false },
        questions: [],
        reason: 'Missing fixture.',
        schemaVersion: 1,
        summary: 'Validation is blocked.',
      }),
    )
    if (blockedOutcome.decision !== 'blocked') throw new Error('Expected blocked')
    expect(formatBlockedComment(issue.uid, issue.inputRevision, blockedOutcome)).toContain(
      '## Automation blocked',
    )

    const resolvedOutcome = parseWorkerOutcome(
      JSON.stringify({
        decision: 'resolved_without_pr',
        iosFollowUp: { reason: '', required: false },
        issueTitle: 'Keep clean-water tasks guarded in Home Assistant',
        questions: [],
        resolution: 'The Home Assistant automation was corrected and verified.',
        resolutionType: 'home_assistant',
        schemaVersion: 1,
        summary: 'No repository change is needed.',
        verification: ['The live trace completed without creating an incorrect task.'],
        visualEvidence: [],
      }),
    )
    if (resolvedOutcome.decision !== 'resolved_without_pr') throw new Error('Expected no-PR resolution')
    expect(
      formatResolvedWithoutPrComment(issue.uid, issue.inputRevision, resolvedOutcome),
    ).toContain('## Resolved without a pull request')

    const readyOutcome = parseWorkerOutcome(
      JSON.stringify({
        changeSummary: ['Changed spacing.'],
        decision: 'ready_for_pr',
        iosFollowUp: { reason: '', required: false },
        pr: { body: 'Body', title: 'Title' },
        questions: [],
        review: { approved: true, findings: [] },
        schemaVersion: 1,
        summary: 'Fixed.',
        tests: [{ command: 'npm test', result: 'passed' }],
      }),
    )
    if (readyOutcome.decision !== 'ready_for_pr') throw new Error('Expected ready_for_pr')
    issue.lastOutcome = readyOutcome
    authorizeRecord(issue)
    if (issue.provenance.kind !== 'active' || !issue.provenance.candidate?.visualEvidence) {
      throw new Error('Expected visual evidence')
    }
    const pullRequestComment = formatPullRequestComment(
      issue.uid,
      issue.inputRevision,
      issue.pr,
      readyOutcome,
      issue.provenance.candidate.visualEvidence,
    )
    expect(pullRequestComment).toContain(issue.pr.url)
    expect(pullRequestComment).toContain('## Proposed fixed behavior')
    expect(pullRequestComment).toContain(
      '![Fixed dashboard spacing](https://github.com/user-attachments/assets/',
    )
    expect(
      formatCompletionComment({
        deployment: {
          deployedSha: 'b'.repeat(40),
          disposition: 'forward',
          runId: 22,
          url: 'https://github.com/SFenton/ha-sfenton-react-dash/actions/runs/22',
        },
        issue,
      }),
    ).toContain('## Fixed and deployed')
    issue.automationKind = 'layout'
    issue.origin = 'github-automation'
    if (issue.provenance.kind !== 'active' || !issue.provenance.merge) {
      throw new Error('Expected merge provenance')
    }
    delete issue.provenance.deployment
    issue.provenance.layoutValidation = {
      conclusion: 'success',
      epoch: issue.provenance.epoch,
      generation: issue.generation,
      mergeSha: issue.provenance.merge.mergeSha,
      observedAt: '2026-09-20T12:06:00.000Z',
      revision: issue.processedRevision,
      workflowHeadSha: issue.provenance.merge.mergeSha,
      workflowRunAttempt: 1,
      workflowRunId: 24,
      workflowUrl: 'https://github.com/SFenton/ha-sfenton-react-dash/actions/runs/24',
    }
    expect(formatLayoutCompletionComment(issue)).toContain('## Fixed and validated')
    expect(formatLayoutCompletionComment(issue)).toContain(
      '**Post-merge layout validation:** https://github.com/SFenton/ha-sfenton-react-dash/actions/runs/24',
    )
  })

  it('replays a failed PR issue-comment publication without losing its receipt or PR', async () => {
    const issue = record()
    authorizeRecord(issue)
    issue.phase = 'pull-request'
    const outcome = parseWorkerOutcome(JSON.stringify({
      changeSummary: ['Corrected the visible layout.'],
      decision: 'ready_for_pr',
      iosFollowUp: { reason: '', required: false },
      pr: { body: 'Corrected layout.', title: 'Correct layout' },
      questions: [],
      review: { approved: true, findings: [] },
      schemaVersion: 1,
      summary: 'The layout was corrected.',
      tests: [{ command: 'npm run test:run', result: 'passed' }],
    }))
    if (outcome.decision !== 'ready_for_pr') throw new Error('Expected ready_for_pr')
    issue.lastOutcome = outcome
    issue.receipts.prCommentPendingAt = '2026-09-24T16:00:00.000Z'
    issue.receipts.prCommentRevision = String(issue.processedRevision)
    let attempts = 0
    let writes = 0
    const post = async (_receipt: string, body: string) => {
      attempts += 1
      if (attempts === 1) throw new Error('Transient issue-comment POST failure')
      return { body }
    }
    const persist = () => { writes += 1 }
    await expect(publishPullRequestIssueComment(issue, outcome, post, persist))
      .rejects.toThrow('Transient issue-comment POST failure')
    expect(issue.receipts.prCommentPendingAt).toBeDefined()
    expect(issue.phase).toBe('pull-request')
    await publishPullRequestIssueComment(issue, outcome, post, persist)
    expect(attempts).toBe(2)
    expect(writes).toBe(1)
    expect(issue.receipts.prCommentPendingAt).toBeUndefined()
    expect(issue.receipts.prCommentPublishedAt).toBeDefined()
    expect(issue.pr?.number).toBe(400)
  })

  it('allows no-PR completion only from an unchanged isolated base', () => {
    const issue = record()
    const baseSha = 'a'.repeat(40)
    issue.provenance = {
      epoch: 'epoch-1',
      generation: issue.generation,
      kind: 'active',
      preparedBaseSha: baseSha,
      resyncAttempts: 0,
      revision: issue.processedRevision,
    }
    const cleanSnapshot = {
      branch: 'copilot/admin-todo-321-g1-fix',
      gitOperations: [],
      headSha: baseSha,
      status: '',
      treeSha: 'b'.repeat(40),
    }
    expect(() =>
      assertResolvedWithoutPullRequestSnapshot(issue, cleanSnapshot, [])
    ).not.toThrow()
    expect(() =>
      assertResolvedWithoutPullRequestSnapshot(issue, cleanSnapshot, ['src/App.tsx'])
    ).toThrow('left repository changes')
    issue.pr = {
      number: 400,
      url: 'https://github.com/SFenton/ha-sfenton-react-dash/pull/400',
    }
    expect(() =>
      assertResolvedWithoutPullRequestSnapshot(issue, cleanSnapshot, [])
    ).toThrow('cannot retain candidate')
  })

  it('skips Home Assistant completion for workflow-filed issues', () => {
    const issue = record()
    expect(adminTodoCompletionRequired(issue)).toBe(true)
    issue.origin = 'github-automation'
    expect(adminTodoCompletionRequired(issue)).toBe(false)
  })

  it('requires the complete deployment receipt boundary', () => {
    const sha = 'a'.repeat(40)
    const receipt = {
      deploymentHash: 'c'.repeat(64),
      deployedAt: '2026-09-20T12:00:00.000Z',
      deployedSha: sha,
      disposition: 'forward',
      leaseReleased: true,
      manifestHash: 'd'.repeat(64),
      panelRegistered: true,
      runAttempt: 2,
      runId: '123',
      sourceSha: sha,
      status: 'success',
      verifiedPaths: [...REQUIRED_DEPLOYMENT_VERIFIED_PATHS, 'assets/app.js'],
      version: 2,
    }
    expect(deploymentReceiptIsAccepted(receipt, sha, { id: 123, runAttempt: 2 })).toBe(true)
    expect(
      deploymentReceiptIsAccepted(
        { ...receipt, disposition: 'artifact-unchanged', deployedSha: 'b'.repeat(40) },
        sha,
      ),
    ).toBe(true)
    expect(deploymentReceiptIsAccepted({ ...receipt, disposition: 'full-rerun-required' }, sha)).toBe(false)
    expect(deploymentReceiptIsAccepted({ ...receipt, leaseReleased: false }, sha)).toBe(false)
    expect(deploymentReceiptIsAccepted({ ...receipt, sourceSha: 'b'.repeat(40) }, sha)).toBe(false)
    expect(deploymentReceiptIsAccepted({ ...receipt, verifiedPaths: [] }, sha)).toBe(false)
    expect(
      deploymentReceiptIsAccepted(
        {
          ...receipt,
          verifiedPaths: receipt.verifiedPaths.filter((path) => path !== 'sfenton-react-panel.js'),
        },
        sha,
      ),
    ).toBe(false)
    expect(
      deploymentReceiptIsAccepted(receipt, sha, { id: 124, runAttempt: 2 }),
    ).toBe(false)
  })

  it('treats a completed failed deployment as a terminal blocked record', () => {
    let failure: unknown
    try {
      assertDeploymentRunSucceeded({
        conclusion: 'failure',
        html_url: 'https://github.com/SFenton/ha-sfenton-react-dash/actions/runs/123',
      })
    } catch (error) {
      failure = error
    }
    expect(failure).toBeInstanceOf(AdminIssueDeploymentRunError)
    expect(failure).toBeInstanceOf(AdminIssueProvenanceError)
    expect(() =>
      assertDeploymentRunSucceeded({
        conclusion: 'success',
        html_url: 'https://github.com/SFenton/ha-sfenton-react-dash/actions/runs/123',
      }),
    ).not.toThrow()
  })

  it('recognizes throttled recovery for a deployment-blocked merged issue', () => {
    const issue = record()
    authorizeRecord(issue)
    if (issue.provenance.kind !== 'active') throw new Error('Expected active provenance')
    issue.provenance.deployment = undefined
    issue.phase = 'blocked'
    issue.lastOutcome = {
      decision: 'blocked',
      iosFollowUp: { reason: '', required: false },
      questions: [],
      reason: 'Deployment run https://github.com/example/actions/runs/123 concluded failure',
      schemaVersion: 1,
      summary: 'Deployment failed.',
      visualEvidence: [],
    }
    expect(hasRecoverableDeployment(issue)).toBe(true)
    expect(deploymentRecoveryDue(issue, Date.parse('2026-09-20T12:10:00.000Z'))).toBe(true)
    issue.receipts.deploymentRecoveryCheckedAt = '2026-09-20T12:08:00.000Z'
    expect(deploymentRecoveryDue(issue, Date.parse('2026-09-20T12:10:00.000Z'))).toBe(false)
    expect(deploymentRecoveryDue(issue, Date.parse('2026-09-20T12:14:00.000Z'))).toBe(true)

    issue.receipts.controllerBlockedReason =
      'No-PR resolution cannot retain candidate, pull-request, merge, or deployment state'
    issue.branch = 'copilot/admin-issue-321-g1'
    issue.worktreePath = '/tmp/admin-issue-321-g1'
    issue.workerRuns = 5
    expect(hasRecoverableDeployment(issue)).toBe(false)
    expect(hasRecoverableExistingRelease(issue)).toBe(true)
    issue.inputRevision += 1
    expect(hasRecoverableExistingRelease(issue)).toBe(false)
    issue.inputRevision = issue.processedRevision
    expect(existingReleaseRecoveryDue(issue, Date.parse('2026-09-20T12:10:00.000Z'))).toBe(true)
    issue.receipts.existingReleaseRecoveryCheckedAt = '2026-09-20T12:08:00.000Z'
    expect(existingReleaseRecoveryDue(issue, Date.parse('2026-09-20T12:10:00.000Z'))).toBe(false)
    expect(existingReleaseRecoveryDue(issue, Date.parse('2026-09-20T12:14:00.000Z'))).toBe(true)
    issue.phase = 'deploying'
    issue.receipts.existingReleaseAwaitingIosAt = '2026-09-20T12:09:00.000Z'
    issue.receipts.iosVerifiedAt = '2026-09-20T12:10:00.000Z'
    expect(existingReleaseRecoveryDue(issue, Date.parse('2026-09-20T12:10:00.000Z'))).toBe(true)
  })

  it('requires an unchanged retained candidate for existing-release closure', () => {
    const issue = record()
    authorizeRecord(issue)
    if (issue.provenance.kind !== 'active' || !issue.provenance.candidate) {
      throw new Error('Expected retained candidate')
    }
    issue.phase = 'blocked'
    issue.branch = 'copilot/admin-issue-321-g1'
    issue.worktreePath = '/tmp/admin-issue-321-g1'
    issue.workerRuns = 5
    issue.receipts.controllerBlockedReason =
      'No-PR resolution cannot retain candidate, pull-request, merge, or deployment state'
    const outcome = parseWorkerOutcome(JSON.stringify({
      decision: 'resolved_without_pr',
      iosFollowUp: { reason: '', required: false },
      issueTitle: 'Fix terminal page spacing',
      questions: [],
      resolution: 'The existing merged release already contains the verified fix.',
      resolutionType: 'no_repository_change',
      schemaVersion: 1,
      summary: 'No duplicate repository change is required.',
      verification: ['The prior pull request is merged and deployed.'],
      visualEvidence: [],
    }))
    const snapshot = {
      branch: issue.branch,
      gitOperations: [],
      headSha: issue.provenance.candidate.headSha,
      status: '',
      treeSha: issue.provenance.candidate.treeSha,
    }

    expect(() =>
      assertExistingReleaseVerificationSnapshot(issue, snapshot, outcome),
    ).not.toThrow()
    expect(() =>
      assertExistingReleaseVerificationSnapshot(
        issue,
        { ...snapshot, status: '? changed-file.ts' },
        outcome,
      ),
    ).toThrow('does not match the retained candidate')
    expect(() =>
      assertExistingReleaseVerificationSnapshot(
        issue,
        snapshot,
        parseWorkerOutcome(JSON.stringify({
          decision: 'blocked',
          iosFollowUp: { reason: '', required: false },
          questions: [],
          reason: 'Verification was inconclusive.',
          schemaVersion: 1,
          summary: 'Blocked.',
          visualEvidence: [],
        })),
      ),
    ).toThrow('no-change outcome')
  })

  it('requires controller-owned merged PR identity and successful protected checks', () => {
    const issue = record()
    issue.branch = 'copilot/admin-issue-321-g1'
    issue.pr = {
      number: 400,
      url: 'https://github.com/SFenton/ha-sfenton-react-dash/pull/400',
    }
    const finalHeadSha = 'e'.repeat(40)
    const mergeSha = 'f'.repeat(40)
    const pullRequest = {
      base: {
        ref: 'master',
        repo: { full_name: 'SFenton/ha-sfenton-react-dash' },
      },
      body: 'Tracked issue: #321\n\n<!-- admin-issue-controller:pr -->',
      draft: false,
      head: {
        ref: issue.branch,
        repo: { full_name: 'SFenton/ha-sfenton-react-dash' },
        sha: finalHeadSha,
      },
      html_url: issue.pr.url,
      merge_commit_sha: mergeSha,
      merged_at: '2026-09-20T12:05:00.000Z',
      number: issue.pr.number,
      state: 'closed' as const,
      user: { id: 123, login: 'SFenton' },
    }
    const mergeCommit = {
      parents: [{ sha: 'a'.repeat(40) }, { sha: finalHeadSha }],
      sha: mergeSha,
    }
    const config = {
      ownerId: 123,
      ownerLogin: 'SFenton',
      repository: 'SFenton/ha-sfenton-react-dash',
    }
    expect(() =>
      assertExistingReleasePullRequestEvidence(
        config,
        issue,
        pullRequest,
        mergeCommit,
      ),
    ).not.toThrow()
    expect(() =>
      assertExistingReleasePullRequestEvidence(
        config,
        issue,
        { ...pullRequest, user: { id: 456, login: 'other' } },
        mergeCommit,
      ),
    ).toThrow('identity or merged state')
    expect(() =>
      assertExistingReleasePullRequestEvidence(
        config,
        issue,
        { ...pullRequest, body: 'Unbound pull request' },
        mergeCommit,
      ),
    ).toThrow('identity or merged state')
    expect(() =>
      assertExistingReleasePullRequestEvidence(
        config,
        issue,
        pullRequest,
        {
          ...mergeCommit,
          parents: [{ sha: 'a'.repeat(40) }, { sha: '0'.repeat(40) }],
        },
      ),
    ).toThrow('does not bind the pull request head')

    const successfulCheck = {
      app: { id: 15368 },
      completed_at: '2026-09-20T12:04:00.000Z',
      conclusion: 'success',
      details_url: 'https://github.com/example/check/22',
      id: 22,
      name: 'Playwright gate',
      status: 'completed',
    }
    expect(
      assertSuccessfulRequiredChecksForHead(
        ['Playwright gate'],
        15368,
        finalHeadSha,
        [successfulCheck],
      ),
    ).toEqual([successfulCheck])
    expect(() =>
      assertSuccessfulRequiredChecksForHead(
        ['Playwright gate'],
        15368,
        finalHeadSha,
        [{ ...successfulCheck, conclusion: 'failure' }],
      ),
    ).toThrow('does not retain the required successful checks')
    expect(() =>
      assertSuccessfulRequiredChecksForHead(
        ['Playwright gate'],
        15368,
        finalHeadSha,
        [{ ...successfulCheck, app: { id: 99 } }],
      ),
    ).toThrow('does not retain the required successful checks')
  })

  it('recovers against the latest successful deployment instead of a newer failure', () => {
    expect(
      latestSuccessfulDeploymentRunPath(
        'SFenton/ha-sfenton-react-dash',
        'deploy-dashboard.yml',
      ),
    ).toBe(
      'repos/SFenton/ha-sfenton-react-dash/actions/workflows/deploy-dashboard.yml/runs?branch=master&event=push&status=success&per_page=1',
    )
  })

  it('binds layout validation to the exact protected master workflow run', async () => {
    const mergeSha = 'd'.repeat(40)
    expect(
      layoutWorkflowRunsPath('SFenton/ha-sfenton-react-dash', mergeSha),
    ).toBe(
      `repos/SFenton/ha-sfenton-react-dash/actions/workflows/playwright.yml/runs?head_sha=${mergeSha}&event=push&per_page=20`,
    )
    const run = {
      conclusion: 'success',
      event: 'push',
      head_branch: 'master',
      head_sha: mergeSha,
      html_url: 'https://github.com/SFenton/ha-sfenton-react-dash/actions/runs/24',
      status: 'completed',
    }
    const layoutJob = {
      conclusion: 'success',
      html_url: `${run.html_url}/job/1`,
      id: 1,
      name: 'Automated layout',
      status: 'completed',
    } as const
    await expect(assertSuccessfulLayoutWorkflowRun(run, mergeSha, [layoutJob])).resolves.toMatchObject({
      layout: 'success',
    })
    await expect(assertSuccessfulLayoutWorkflowRun(
      { ...run, conclusion: 'failure' }, mergeSha, [layoutJob],
    )).resolves.toMatchObject({ layout: 'success' })
    await expect(assertSuccessfulLayoutWorkflowRun(
      { ...run, conclusion: 'cancelled' }, mergeSha, [layoutJob],
    )).rejects.toThrow('concluded cancelled')
    await expect(assertSuccessfulLayoutWorkflowRun(
      { ...run, head_sha: 'f'.repeat(40) }, mergeSha, [layoutJob],
    )).rejects.toThrow('does not bind exact push head')
  })

  it('distinguishes the Automated layout job from unrelated workflow failures', () => {
    const completed = (name: string, conclusion: string | null, id: number) => ({
      conclusion,
      html_url: `https://github.com/SFenton/ha-sfenton-react-dash/actions/runs/1/job/${id}`,
      id,
      name,
      status: 'completed',
    })
    const successful = automatedLayoutJobVerdict([
      completed('Automated layout', 'success', 1),
      completed('test (1)', 'failure', 2),
      completed('Playwright gate', 'failure', 3),
      completed('Report automated layout failure', 'failure', 4),
    ])
    expect(successful).toMatchObject({
      layout: 'success',
      unrelatedFailures: [{ name: 'test (1)' }],
    })
    expect(automatedLayoutJobVerdict([
      completed('Automated layout', 'failure', 1),
    ]).layout).toBe('failure')
    expect(automatedLayoutJobVerdict([]).layout).toBe('missing')
    expect(automatedLayoutJobVerdict([{
      ...completed('Automated layout', null, 1),
      status: 'in_progress',
    }]).layout).toBe('pending')
    expect(automatedLayoutJobVerdict([
      completed('Automated layout', 'skipped', 1),
    ]).layout).toBe('not-run')
    expect(() => automatedLayoutJobVerdict([
      completed('Automated layout', 'success', 1),
      completed('Automated layout', 'success', 2),
    ])).toThrow('more than one')
  })

  it('plans post-merge layout failure recovery at the exact follow-up boundary', () => {
    const completedAtMs = Date.parse('2026-10-04T12:00:00.000Z')
    const input = {
      completedAtMs,
      followUps: 0,
      maxFollowUps: 2,
      nowMs: completedAtMs + 9 * 60_000 + 59_999,
    }
    expect(postMergeLayoutFailurePlan({ ...input, followUpIssueNumber: 99 })).toBe('supersede')
    expect(postMergeLayoutFailurePlan(input)).toBe('wait')
    expect(postMergeLayoutFailurePlan({
      ...input,
      nowMs: completedAtMs + 10 * 60_000,
    })).toBe('follow-up')
    expect(postMergeLayoutFailurePlan({
      ...input,
      followUps: 2,
      nowMs: completedAtMs + 10 * 60_000,
    })).toBe('block')
  })

  it('builds bounded master-red issue reports without automation markers', () => {
    const details = masterRedIssueDetails({
      head_sha: 'a'.repeat(40),
      html_url: 'https://github.com/SFenton/ha-sfenton-react-dash/actions/runs/7',
      id: 7,
    }, Array.from({ length: 20 }, (_, index) => ({
      name: `test shard ${index} with an intentionally long display name`,
      url: `https://github.com/SFenton/ha-sfenton-react-dash/actions/jobs/${index}`,
    })))
    expect(details.marker).toBe('<!-- master-ci-failure-run-7 -->')
    expect(details.title).toHaveLength(120)
    expect(details.body).toContain('Automated layout job passed')
    expect(details.body).not.toContain('layout-failure-commit-')
  })

  it('treats every owner-filed body edit after intake as a new requirement input', () => {
    expect(ownerFiledBodyEdit({ issueBodySha256: 'a'.repeat(64), origin: 'github-owner' })).toBe(true)
    expect(ownerFiledBodyEdit({ issueBodySha256: undefined, origin: 'github-owner' })).toBe(false)
    expect(ownerFiledBodyEdit({ issueBodySha256: 'a'.repeat(64), origin: 'github-automation' })).toBe(false)
    expect(ownerFiledBodyEdit({ issueBodySha256: 'a'.repeat(64), origin: undefined })).toBe(false)
  })

  it('resumes an interrupted owner re-triage without starting another generation', () => {
    expect(ownerRetriageStartGeneration({ receipts: {} }, 11)).toBeUndefined()
    expect(ownerRetriageStartGeneration({
      receipts: { ownerRetriageCommentId: '10', ownerRetriageFromGeneration: '2' },
    }, 11)).toBeUndefined()
    expect(ownerRetriageStartGeneration({
      receipts: { ownerRetriageCommentId: '11', ownerRetriageFromGeneration: '2' },
    }, 11)).toBe(2)
    expect(() => ownerRetriageStartGeneration({
      receipts: { ownerRetriageCommentId: '11', ownerRetriageFromGeneration: 'x' },
    }, 11)).toThrow('Owner re-triage receipt is invalid')
  })

  it('releases the serial lane while a protected replay is still running', () => {
    const nowMs = Date.parse('2026-10-04T20:00:00Z')
    const waiting = {
      generation: 1,
      phase: 'deploying' as const,
      receipts: {
        layoutReplayKey: '1:1',
        layoutReplayPollAfter: '2026-10-04T20:05:00Z',
        retryEpoch: '1',
      },
    }
    expect(layoutReplayPollDeferred(waiting, nowMs)).toBe(true)
    expect(layoutReplayPollDeferred(waiting, Date.parse('2026-10-04T20:05:00Z'))).toBe(false)
    expect(layoutReplayPollDeferred({ ...waiting, phase: 'blocked' }, nowMs)).toBe(false)
    expect(layoutReplayPollDeferred({ ...waiting, generation: 2 }, nowMs)).toBe(false)
    expect(layoutReplayPollDeferred({
      ...waiting,
      receipts: { ...waiting.receipts, retryEpoch: '2' },
    }, nowMs)).toBe(false)
    expect(layoutReplayPollDeferred({
      ...waiting,
      receipts: { layoutReplayKey: '1:0', layoutReplayPollAfter: '2026-10-04T20:05:00Z' },
    }, nowMs)).toBe(true)
  })

  it('binds a protected replay only to a valid dispatch run ID', () => {
    expect(dispatchedWorkflowRunId({ workflow_run_id: 37167778164 })).toBe(37167778164)
    expect(dispatchedWorkflowRunId(undefined)).toBeUndefined()
    expect(dispatchedWorkflowRunId({ workflow_run_id: '42' })).toBeUndefined()
    expect(dispatchedWorkflowRunId({ workflow_run_id: 0 })).toBeUndefined()
    expect(dispatchedWorkflowRunId({ workflow_run_id: 1.5 })).toBeUndefined()
  })

  it('restores the exact ready outcome from the retained successful worker log', () => {
    const stateDirectory = mkdtempSync(join(homedir(), '.admin-issue-controller-recovery-test-'))
    temporaryDirectories.push(stateDirectory)
    mkdirSync(join(stateDirectory, 'worker-logs'), { recursive: true })
    const issue = record()
    authorizeRecord(issue)
    if (issue.provenance.kind !== 'active') throw new Error('Expected active provenance')
    issue.provenance.deployment = undefined
    issue.phase = 'blocked'
    issue.workerRuns = 1
    issue.lastOutcome = {
      decision: 'blocked',
      iosFollowUp: { reason: '', required: false },
      questions: [],
      reason: 'Deployment run https://github.com/example/actions/runs/123 concluded failure',
      schemaVersion: 1,
      summary: 'Deployment failed.',
      visualEvidence: [],
    }
    const visualEvidence = issue.provenance.candidate?.visualEvidence?.map((evidence) => ({
      alt: evidence.alt,
      caption: evidence.caption,
      path: evidence.path,
    })) ?? []
    const readyOutcome = {
      changeSummary: ['Fixed the issue.'],
      decision: 'ready_for_pr',
      iosFollowUp: { reason: '', required: false },
      pr: { body: 'Body', title: 'Title' },
      questions: [],
      review: { approved: true, findings: [] },
      schemaVersion: 1,
      summary: 'Fixed.',
      tests: [{ command: 'npm test', result: 'passed' }],
      visualEvidence,
    }
    writeFileSync(
      join(stateDirectory, 'worker-logs', 'issue-321-run-1.jsonl'),
      `${JSON.stringify({
        data: { content: JSON.stringify(readyOutcome) },
        type: 'assistant.message',
      })}\n`,
    )
    expect(
      restoreReadyOutcomeFromWorkerLog({ stateDirectory }, issue).decision,
    ).toBe('ready_for_pr')
    expect(issue.lastOutcome?.decision).toBe('ready_for_pr')
  })

  it('verifies deployment ancestry with git rather than SHA ordering', async () => {
    const repository = mkdtempSync(join(homedir(), '.admin-issue-controller-ancestry-test-'))
    temporaryDirectories.push(repository)
    execFileSync('git', ['init', '--quiet'], { cwd: repository })
    execFileSync('git', ['config', 'user.name', 'Controller Test'], { cwd: repository })
    execFileSync('git', ['config', 'user.email', 'controller@example.invalid'], {
      cwd: repository,
    })
    writeFileSync(join(repository, 'one.txt'), 'one\n')
    execFileSync('git', ['add', 'one.txt'], { cwd: repository })
    execFileSync('git', ['commit', '--quiet', '-m', 'one'], { cwd: repository })
    const first = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: repository,
      encoding: 'utf8',
    }).trim()
    writeFileSync(join(repository, 'two.txt'), 'two\n')
    execFileSync('git', ['add', 'two.txt'], { cwd: repository })
    execFileSync('git', ['commit', '--quiet', '-m', 'two'], { cwd: repository })
    const second = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: repository,
      encoding: 'utf8',
    }).trim()

    await expect(commitIsAncestor(repository, first, second)).resolves.toBe(true)
    await expect(commitIsAncestor(repository, second, first)).resolves.toBe(false)
    const deployment = {
      receipt: {
        deployedAt: '2026-09-20T12:06:00.000Z',
        deployedSha: second,
      },
      run: {
        head_sha: second,
      },
    }
    await expect(
      assertDeploymentCoversMergeSha(
        { repositoryPath: repository },
        first,
        '2026-09-20T12:05:00.000Z',
        deployment,
        second,
      ),
    ).resolves.toBeUndefined()
    await expect(
      assertDeploymentCoversMergeSha(
        { repositoryPath: repository },
        second,
        '2026-09-20T12:05:00.000Z',
        {
          ...deployment,
          receipt: { ...deployment.receipt, deployedSha: first },
        },
        second,
      ),
    ).rejects.toThrow('does not contain the verified issue merge')
    await expect(
      assertDeploymentCoversMergeSha(
        { repositoryPath: repository },
        first,
        '2026-09-20T12:07:00.000Z',
        deployment,
        second,
      ),
    ).rejects.toThrow('predates the verified issue merge')
  })
})

describe('admin issue controller security configuration', () => {
  it('classifies dashboard runtime files for proposed-behavior evidence', () => {
    expect(candidateRequiresVisualEvidence(['src/App.tsx'])).toBe(true)
    expect(candidateRequiresVisualEvidence(['public/icon.svg'])).toBe(true)
    expect(candidateRequiresVisualEvidence(['index.html'])).toBe(true)
    expect(candidateRequiresVisualEvidence(['src/App.test.tsx', 'e2e/app.spec.ts', 'docs/app.md'])).toBe(false)
    expect(
      candidateRequiresVisualEvidence(
        ['src/components/hass/FocusController.tsx'],
        { reason: 'Focus restoration has no distinct visible state.', required: false },
      ),
    ).toBe(false)
    expect(
      candidateRequiresVisualEvidence(
        ['src/components/core/Page.module.css'],
        { reason: 'The worker incorrectly classified the change as invisible.', required: false },
      ),
    ).toBe(true)
  })

  describe('locked host retry of the #242 research mount failure', () => {
    it('requires the exact manual arguments and installed controller path', async () => {
      const { config, root } = await researchMountRetryFixture()
      const uid = '9ec721c0-b834-11f1-9e46-525400aeeeef'
      expect(parseResearchMountRetryArgs(['--issue', '242', '--uid', uid]))
        .toEqual({ issueNumber: 242, uid })
      for (const args of [
        ['--issue', '240', '--uid', uid],
        ['--issue', '242', '--uid', 'other-uid'],
        ['--issue', '0242', '--uid', uid],
        ['--issue', '242', '--uid', uid, '--force'],
        [],
      ]) {
        expect(() => parseResearchMountRetryArgs(args)).toThrow('requires --issue 242 --uid')
      }
      const installed = join(root, 'installed')
      mkdirSync(installed)
      const controller = join(installed, 'controller.mjs')
      writeFileSync(controller, 'export {}\n', { mode: 0o600 })
      writeFileSync(config.workerExtensionPath, 'export {}\n', { mode: 0o600 })
      expect(() => assertInstalledResearchMountRetryController(config, controller)).not.toThrow()
      expect(() => assertInstalledResearchMountRetryController(config, join(root, 'scripts/controller.ts')))
        .toThrow('must use the installed controller')
      chmodSync(controller, 0o644)
      expect(() => assertInstalledResearchMountRetryController(config, controller))
        .toThrow('must not be readable by group')
    })

    it('requires #270 merged with pinned checks and an identical installed repaired extension', async () => {
      const { config, pr, checks, repairEvidence, proof } = await researchMountRetryFixture()
      expect(proof).toMatchObject({
        checkRunIds: [9001],
        extensionSha256: expect.stringMatching(/^[a-f0-9]{64}$/),
        headSha: pr.head.sha,
        mergeSha: pr.merge_commit_sha,
        repairPrNumber: 270,
      })
      const verify = (
        candidate = pr,
        runs = checks,
        evidence = repairEvidence,
      ) => assertProtectedResearchMountRepair(config, candidate, runs, evidence)
      expect(() => verify({ ...pr, state: 'open', merged_at: null }))
        .toThrow('not the protected owner merge')
      expect(() => verify({ ...pr, user: { id: 1, login: 'not-SFenton' } }))
        .toThrow('not the protected owner merge')
      expect(() => verify({
        ...pr, base: { ...pr.base, repo: { full_name: 'other/repository' } },
      })).toThrow('not the protected owner merge')
      expect(() => verify(pr, [{ ...checks[0], conclusion: 'failure' }]))
        .toThrow('required successful checks')
      expect(() => verify(pr, [{ ...checks[0], app: { id: 1 } }]))
        .toThrow('required successful checks')
      expect(() => verify(pr, checks, { ...repairEvidence, mergeIsAncestor: false }))
        .toThrow('not a normal ancestor')
      expect(() => verify(pr, checks, {
        ...repairEvidence, mergeParents: ['a'.repeat(40), 'f'.repeat(40)],
      })).toThrow('not a normal ancestor')
      expect(() => verify(pr, checks, {
        ...repairEvidence, installedExtension: repairEvidence.priorExtension,
      })).toThrow('does not match the protected repair')
      expect(() => verify(pr, checks, {
        ...repairEvidence, masterExtension: repairEvidence.priorExtension,
      })).toThrow('does not match the protected repair')
      expect(() => verify(pr, checks, {
        ...repairEvidence, headExtension: repairEvidence.priorExtension,
      })).toThrow('does not match the protected repair')
    })

    it('records one locked host receipt and replays only the existing owner revision', async () => {
      const fixture = await researchMountRetryFixture()
      const { config, issue, observation, proof, state, root } = fixture
      const priorInputs = JSON.stringify(issue.inputs)
      const priorOutcome = JSON.stringify(issue.lastOutcome)
      const observe = vi.fn(async () => structuredClone(observation))
      const verifyRepair = vi.fn(async () => proof)
      const persist = vi.fn(() => {
        assertAdminIssueControllerState(state)
        writeFileSync(join(config.stateDirectory, 'state.json'), JSON.stringify(state), { mode: 0o600 })
      })
      const effects = {
        observe,
        verifyRepair,
        persist,
        timestamp: () => '2026-09-26T09:10:00.000Z',
      }
      expect(assertResearchMountRetryRecord(config, state, 242, issue.uid).receiptKey)
        .toBe('researchMountRetry:g1')
      const result = await withControllerLock(config, async () => {
        expect(existsSync(join(config.stateDirectory, 'controller.lock'))).toBe(true)
        await expect(withControllerLock(config, async () => {})).rejects.toThrow('already held')
        return await queueHostResearchMountRetry(config, state, 242, issue.uid, effects)
      })
      expect(existsSync(join(config.stateDirectory, 'controller.lock'))).toBe(false)
      expect(observe).toHaveBeenCalledTimes(2)
      expect(verifyRepair).toHaveBeenCalledTimes(1)
      expect(persist).toHaveBeenCalledTimes(1)
      expect(result.receiptKey).toBe('researchMountRetry:g1')
      expect(result.receipt).toMatchObject({
        event: 'host-retry-research-mount',
        generation: 1,
        inputRevision: 2,
        processedRevisionBefore: 2,
        processedRevisionAfter: 1,
        replayedOwnerRevision: 2,
        ownerCommentId: 101,
        ownerBodySha256: createHash('sha256')
          .update('Show me mockups of each example').digest('hex'),
        mergeSha: proof.mergeSha,
        extensionSha256: proof.extensionSha256,
      })
      expect(JSON.parse(issue.receipts[result.receiptKey])).toEqual(result.receipt)
      expect(issue.phase).toBe('queued')
      expect(issue.generation).toBe(1)
      expect(issue.inputRevision).toBe(2)
      expect(issue.processedRevision).toBe(1)
      expect(issue.receipts.researchOnlyScope).toBe('true')
      expect(researchOnlyRequested(issue, observation.issue.body ?? '')).toBe(true)
      expect(issue.pr).toBeUndefined()
      expect(JSON.stringify(issue.inputs)).toBe(priorInputs)
      expect(JSON.stringify(issue.lastOutcome)).toBe(priorOutcome)
      expect(pendingIssueWorkers(state, { has: () => false })).toContain(issue)
      expect(buildWorkerPrompt(workerInputSnapshot(issue), observation.issue.body ?? ''))
        .toContain('Show me mockups of each example')
      const persisted = JSON.parse(readFileSync(join(root, 'state/state.json'), 'utf8'))
      expect(persisted.issues[issue.uid].processedRevision).toBe(1)
      expect(statSync(join(root, 'state/state.json')).mode & 0o777).toBe(0o600)
      await expect(withControllerLock(config, async () =>
        await queueHostResearchMountRetry(config, state, 242, issue.uid, effects)))
        .rejects.toThrow('already attempted for this generation')
      expect(persist).toHaveBeenCalledTimes(1)
    })

    it('refuses wrong identity, state, prior retry, or untrusted research provenance without writing', async () => {
      const fixture = await researchMountRetryFixture()
      const { config, observation, proof } = fixture
      const reject = async (
        mutate: (state: AdminIssueControllerState) => void,
        reason: string,
      ) => {
        const state = structuredClone(fixture.state)
        mutate(state)
        const before = JSON.stringify(state)
        const persist = vi.fn()
        await expect(queueHostResearchMountRetry(config, state, 242, fixture.issue.uid, {
          observe: async () => observation,
          verifyRepair: async () => proof,
          persist,
          timestamp: () => '2026-09-26T09:10:00.000Z',
        })).rejects.toThrow(reason)
        expect(JSON.stringify(state)).toBe(before)
        expect(persist).not.toHaveBeenCalled()
      }
      await expect(queueHostResearchMountRetry(config, structuredClone(fixture.state),
        240, fixture.issue.uid, {
          observe: async () => observation,
          verifyRepair: async () => proof,
          persist: () => { throw new Error('Unexpected state write') },
          timestamp: () => '2026-09-26T09:10:00.000Z',
        })).rejects.toThrow('exact #242 Admin UID')
    await expect(queueHostResearchMountRetry(config, structuredClone(fixture.state),
        242, 'different-owner-uid', {
          observe: async () => observation,
          verifyRepair: async () => proof,
          persist: () => { throw new Error('Unexpected state write') },
          timestamp: () => '2026-09-26T09:10:00.000Z',
        })).rejects.toThrow('exact #242 Admin UID')
      await reject((state) => { state.activeUid = fixture.issue.uid }, 'claim-free')
      await reject((state) => {
        state.issues[fixture.issue.uid].workerClaim = {
          generation: 1, id: 'already-running', inputRevision: 2, startedAt: fixture.issue.createdAt,
        }
      }, 'claim-free')
      await reject((state) => { state.issues[fixture.issue.uid].phase = 'awaiting-user' }, 'not solely')
      await reject((state) => { state.issues[fixture.issue.uid].receipts.researchOnlyScope = 'false' }, 'not solely')
      await reject((state) => {
        const outcome = state.issues[fixture.issue.uid].lastOutcome
        if (outcome?.decision !== 'blocked') throw new Error('Expected blocked outcome')
        outcome.reason = 'An unrelated Home Assistant service is unavailable.'
      }, 'not solely')
      await reject((state) => {
        state.issues[fixture.issue.uid].pr = {
          number: 300, url: 'https://github.com/SFenton/ha-sfenton-react-dash/pull/300',
        }
      }, 'not solely')
      await reject((state) => {
        const provenance = state.issues[fixture.issue.uid].provenance
        if (provenance.kind !== 'active') throw new Error('Expected active provenance')
        Object.assign(provenance, { candidate: { headSha: 'b'.repeat(40) } })
      }, 'not solely')
      await reject((state) => {
        const provenance = state.issues[fixture.issue.uid].provenance
        if (provenance.kind !== 'active') throw new Error('Expected active provenance')
        Object.assign(provenance, { merge: { mergeSha: 'c'.repeat(40) } })
      }, 'not solely')
      await reject((state) => {
        state.issues[fixture.issue.uid].releaseClaim = {
          generation: 1, id: 'already-releasing', inputRevision: 2, startedAt: fixture.issue.createdAt,
        }
      }, 'claim-free')
      await reject((state) => {
        state.issues[fixture.issue.uid].receipts['researchMountRetry:g1'] = '{}'
      }, 'already attempted')
      await reject((state) => {
        state.issues[fixture.issue.uid].receipts['researchMountRetry:g2'] = '{}'
      }, 'not solely')
      await reject((state) => {
        state.issues[fixture.issue.uid].receipts.workerRetryAfter = '2026-09-26T09:20:00Z'
      }, 'not solely')
      await reject((state) => {
        state.issues[fixture.issue.uid].inputRevision = 3
      }, 'unchanged processed owner request')
      await reject((state) => {
        Object.assign(state.issues[fixture.issue.uid], {
          researchMockups: { images: [{ uploadAttemptedAt: fixture.issue.createdAt }] },
        })
      }, 'not solely')
      await reject((state) => {
        state.pendingUploads = { [todoIntakeKey(fixture.issue.uid)]: [{
          id: 'unresolved',
          localPath: '/private/test-only-unresolved.png',
          mediaType: 'image/png',
          name: 'unresolved.png',
          sha256: 'f'.repeat(64),
          sizeBytes: 1,
          startedAt: fixture.issue.createdAt,
          status: 'uploading',
        }] }
      }, 'unresolved Admin To-Do intake')
    })

    it('refuses drifted GitHub inputs, HA source, and worker tree before any journal write', async () => {
      const fixture = await researchMountRetryFixture()
      const { config, proof } = fixture
      const reject = async (
        mutate: (observation: typeof fixture.observation) => void,
        reason: string,
      ) => {
        const state = structuredClone(fixture.state)
        const observation = structuredClone(fixture.observation)
        mutate(observation)
        const before = JSON.stringify(state)
        const persist = vi.fn()
        await expect(queueHostResearchMountRetry(config, state, 242, fixture.issue.uid, {
          observe: async () => observation,
          verifyRepair: async () => proof,
          persist,
          timestamp: () => '2026-09-26T09:10:00.000Z',
        })).rejects.toThrow(reason)
        expect(JSON.stringify(state)).toBe(before)
        expect(persist).not.toHaveBeenCalled()
      }
      await reject((observed) => { observed.issue.state = 'closed' }, 'bound, open GitHub issue')
      await reject((observed) => {
        observed.issue.body = `${observed.issue.body ?? ''}\nEdited by owner`
      }, 'body changed since intake')
      await reject((observed) => {
        observed.issue.user = { id: 1, login: 'SFenton' }
      }, 'lost its owner or UID')
      await reject((observed) => {
        observed.comments.push({
          ...observed.comments[1],
          body: 'I changed my mind',
          id: 103,
          updated_at: '2026-09-26T09:00:00Z',
        })
      }, 'comment cursor is stale')
      await reject((observed) => { observed.comments[1].body = 'Approve implementation' },
        'owner comment is not the unchanged')
      await reject((observed) => {
        observed.comments[1].updated_at = '2026-09-26T09:00:00Z'
      }, 'owner comment is not the unchanged')
      await reject((observed) => {
        observed.comments[0].body = observed.comments[0].body?.replace('Pre-wash lockout:', 'Different policy:') ?? ''
      }, 'original three-option question')
      await reject((observed) => {
        observed.comments[2].body = [
          CONTROLLER_COMMENT_MARKER,
          controllerReceiptMarker(fixture.issue.uid, 'blocked-r2'),
          'An unrelated failure',
        ].join('\n')
      }, 'original three-option question')
      await reject((observed) => { observed.todoItems[0].summary = 'Edited after the owner request' },
        'Admin To-Do source changed')
      await reject((observed) => { observed.todoItems[0].status = 'completed' },
        'Admin To-Do source changed')
      await reject((observed) => { observed.todoItems = [] },
        'Admin To-Do source changed')
      await reject((observed) => { observed.worktree.branch = 'unexpected-branch' },
        'not the clean prepared base')
      await reject((observed) => { observed.worktree.status = '1 .M N... src/locked.ts' },
        'not the clean prepared base')
      await reject((observed) => { observed.changed.push('src/locked.ts') },
        'not the clean prepared base')
      await reject((observed) => {
        observed.remoteBranch = 'published-head refs/heads/copilot/admin-todo-242-g1-fixture'
      }, 'not the clean prepared base')

      writeFileSync(join(fixture.worktreePath, 'src/locked.ts'), 'export const changed = true\n')
      const dirty = structuredClone(fixture.observation)
      dirty.worktree = await readWorktreeSnapshot(fixture.worktreePath)
      dirty.changed = ['src/locked.ts']
      const state = structuredClone(fixture.state)
      const before = JSON.stringify(state)
      const persist = vi.fn()
      await expect(queueHostResearchMountRetry(config, state, 242, fixture.issue.uid, {
        observe: async () => dirty,
        verifyRepair: async () => proof,
        persist,
        timestamp: () => '2026-09-26T09:10:00.000Z',
      })).rejects.toThrow('not the clean prepared base')
      expect(JSON.stringify(state)).toBe(before)
      expect(persist).not.toHaveBeenCalled()
    })

    it('refuses a second live observation that drifts while the protected merge is checked', async () => {
      const fixture = await researchMountRetryFixture()
      const state = structuredClone(fixture.state)
      const later = structuredClone(fixture.observation)
      later.issue.updated_at = '2026-09-26T09:01:00Z'
      const observe = vi.fn()
        .mockResolvedValueOnce(fixture.observation)
        .mockResolvedValueOnce(later)
      const persist = vi.fn()
      const before = JSON.stringify(state)
      await expect(queueHostResearchMountRetry(
        fixture.config, state, 242, fixture.issue.uid, {
          observe,
          verifyRepair: async () => fixture.proof,
          persist,
          timestamp: () => '2026-09-26T09:10:00.000Z',
        },
      )).rejects.toThrow('input changed during protected repair verification')
      expect(observe).toHaveBeenCalledTimes(2)
      expect(JSON.stringify(state)).toBe(before)
      expect(persist).not.toHaveBeenCalled()
      await expect(queueHostResearchMountRetry(
        fixture.config, state, 242, fixture.issue.uid, {
          observe: async () => fixture.observation,
          verifyRepair: async () => { throw new Error('PR #270 still running CI') },
          persist,
          timestamp: () => '2026-09-26T09:10:00.000Z',
        },
      )).rejects.toThrow('PR #270 still running CI')
      expect(JSON.stringify(state)).toBe(before)
      expect(persist).not.toHaveBeenCalled()

      const swappedState = structuredClone(fixture.state)
      const swappedPersist = vi.fn()
      await expect(queueHostResearchMountRetry(
        fixture.config, swappedState, 242, fixture.issue.uid, {
          observe: async () => fixture.observation,
          verifyRepair: async () => {
            const record = swappedState.issues[fixture.issue.uid]
            record.inputs[1] = { ...record.inputs[1] }
            return fixture.proof
          },
          persist: swappedPersist,
          timestamp: () => '2026-09-26T09:10:00.000Z',
        },
      )).rejects.toThrow('input changed during protected repair verification')
      expect(swappedPersist).not.toHaveBeenCalled()
    })

    it('refuses an edited original report even when intake advanced only the issue-body hash', async () => {
      const fixture = await researchMountRetryFixture()
      const state = structuredClone(fixture.state)
      const observed = structuredClone(fixture.observation)
      observed.issue.body = observed.issue.body?.replace(
        "I don't want you to actually go implement anything yet",
        'I authorize implementation now',
      ) ?? ''
      state.issues[fixture.issue.uid].issueBodySha256 =
        createHash('sha256').update(observed.issue.body).digest('hex')
      const before = JSON.stringify(state)
      const persist = vi.fn()
      await expect(queueHostResearchMountRetry(
        fixture.config, state, 242, fixture.issue.uid, {
          observe: async () => observed,
          verifyRepair: async () => fixture.proof,
          persist,
          timestamp: () => '2026-09-26T09:10:00.000Z',
        },
      )).rejects.toThrow('GitHub issue body changed since intake')
      expect(JSON.stringify(state)).toBe(before)
      expect(persist).not.toHaveBeenCalled()
    })
  })

  it('authorizes iOS follow-up only for explicit browser-specific issue evidence', () => {
    const requested = {
      reason: 'Physical Safari keyboard behavior cannot be certified on Linux WebKit.',
      required: true,
    }
    expect(
      authorizedIosFollowUp(
        'The bottom action is obscured by the software keyboard on iPhone.',
        ['src/components/core/ModalSheet.tsx'],
        requested,
      ),
    ).toEqual(requested)
    expect(
      authorizedIosFollowUp(
        'The vacuum totals do not match and focus should return to the report.',
        ['src/components/hass/VacuumCard.tsx'],
        requested,
      ),
    ).toEqual({ reason: '', required: false })
    expect(
      authorizedIosFollowUp(
        'My iPhone never registered me as arriving home.',
        ['src/components/hass/VacuumCard.tsx'],
        requested,
      ),
    ).toEqual({ reason: '', required: false })
  })

  it('revokes persisted iOS gates that no longer satisfy the canonical issue policy', () => {
    const issue = record()
    authorizeRecord(issue)
    issue.phase = 'awaiting-user'
    issue.receipts.awaitingIosVerificationAt = '2026-09-20T12:06:00.000Z'
    issue.lastOutcome = {
      changeSummary: ['Balanced terminal spacing.'],
      decision: 'ready_for_pr',
      iosFollowUp: {
        reason: 'Physical Safari safe-area behavior requires manual verification.',
        required: true,
      },
      pr: { body: 'Fix terminal spacing.', title: 'Fix terminal spacing' },
      questions: [],
      review: { approved: true, findings: [] },
      schemaVersion: 1,
      summary: 'Balanced terminal spacing.',
      tests: [{ command: 'npm run test:change-policy', result: 'passed' }],
      visualChange: { reason: 'The spacing is visible.', required: true },
      visualEvidence: [],
    }

    appendIssueInput(issue, {
      body: [
        '## Autonomous repair policy update',
        '',
        'Resume this session under the hardened controller contract.',
        'The existing manual iOS follow-up remains.',
      ].join('\n'),
      createdAt: '2026-09-20T12:06:30.000Z',
      externalId: 'comment:policy',
      source: 'issue-comment',
    })
    appendIssueInput(issue, {
      body: '## Proposed fixed behavior\n\nMock iPhone Safari viewport evidence.',
      createdAt: '2026-09-20T12:06:45.000Z',
      externalId: 'comment:evidence',
      source: 'issue-comment',
    })
    const genericReport = canonicalIssueTextForIos(
      issue,
      '## Admin To-Do\n\nBalance terminal page spacing around Quick Links.',
    )
    expect(genericReport).not.toContain('manual iOS follow-up')
    expect(genericReport).not.toContain('Mock iPhone Safari viewport evidence')
    expect(reauthorizePersistedIosFollowUp(issue, genericReport)).toBe(true)
    expect(issue.lastOutcome.iosFollowUp).toEqual({ reason: '', required: false })
    expect(issue.receipts.awaitingIosVerificationAt).toBeUndefined()

    issue.lastOutcome.iosFollowUp = {
      reason: 'Physical Safari keyboard behavior cannot be certified on Linux WebKit.',
      required: true,
    }
    issue.receipts.awaitingIosVerificationAt = '2026-09-20T12:07:00.000Z'
    const iosReport = canonicalIssueTextForIos(
      issue,
      'The software keyboard on iPhone Safari obscures the modal action.',
    )
    expect(reauthorizePersistedIosFollowUp(issue, iosReport)).toBe(false)
    expect(issue.lastOutcome.iosFollowUp.required).toBe(true)
    expect(issue.receipts.awaitingIosVerificationAt).toBe(
      '2026-09-20T12:07:00.000Z',
    )
  })

  it('resumes a Copilot worker session only when its session state exists', () => {
    const workerHome = mkdtempSync(join(homedir(), '.admin-issue-session-test-'))
    temporaryDirectories.push(workerHome)
    const sessionId = 'fdc5c356-c9f0-42c1-8b54-492e5ea48f35'
    expect(workerSessionExists({ workerHome }, sessionId)).toBe(false)
    const sessionState = join(workerHome, '.copilot/session-state', sessionId)
    mkdirSync(sessionState, { recursive: true })
    expect(workerSessionExists({ workerHome }, sessionId)).toBe(false)
    writeFileSync(join(sessionState, 'events.jsonl'), '{}\n')
    expect(workerSessionExists({ workerHome }, sessionId)).toBe(true)
    expect(workerSessionExists({ workerHome }, randomUUID())).toBe(false)
    expect(workerSessionExists({ workerHome }, '../escape')).toBe(false)

    const commonArgs = ['--model', 'claude-opus-5.6']
    expect(buildCopilotWorkerArgs(sessionId, 'admin-issue-167-task', commonArgs, false)).toEqual([
      `--session-id=${sessionId}`,
      '--name',
      'admin-issue-167-task',
      ...commonArgs,
    ])
    expect(buildCopilotWorkerArgs(sessionId, 'admin-issue-167-task', commonArgs, true)).toEqual([
      `--session-id=${sessionId}`,
      ...commonArgs,
    ])
    const existingSession = {
      exitCode: 1,
      stderr: "error: option '-n, --name <name>' cannot be used with option '--session-id <id>' " +
        'when it resolves to an existing or remote session or task.',
    }
    expect(shouldRetryWorkerSessionWithoutName(true, existingSession)).toBe(true)
    expect(shouldRetryWorkerSessionWithoutName(false, existingSession)).toBe(false)
    expect(shouldRetryWorkerSessionWithoutName(true, { ...existingSession, exitCode: 0 })).toBe(false)
    expect(shouldRetryWorkerSessionWithoutName(true, { exitCode: 1, stderr: 'quota exceeded' }))
      .toBe(false)
  })

  it('resumes a Claude Code fallback session only when its transcript exists', () => {
    const workerHome = mkdtempSync(join(homedir(), '.admin-issue-session-test-'))
    temporaryDirectories.push(workerHome)
    const sessionId = 'fdc5c356-c9f0-42c1-8b54-492e5ea48f35'
    expect(workerClaudeSessionExists({ workerHome }, sessionId)).toBe(false)
    const project = join(workerHome, '.claude/projects/-worktree')
    mkdirSync(project, { recursive: true })
    writeFileSync(join(project, `${sessionId}.jsonl`), '{}\n')
    expect(workerClaudeSessionExists({ workerHome }, sessionId)).toBe(true)
    expect(workerClaudeSessionExists({ workerHome }, randomUUID())).toBe(false)
    // Copilot session state under the same ID does not count as a Claude transcript.
    expect(workerSessionExists({ workerHome }, sessionId)).toBe(false)

    const commonArgs = ['--print', '--model', 'claude-opus-5-6']
    expect(buildClaudeWorkerArgs(sessionId, 'admin-issue-167-task', commonArgs, false)).toEqual([
      '--session-id',
      sessionId,
      '--name',
      'admin-issue-167-task',
      ...commonArgs,
    ])
    expect(buildClaudeWorkerArgs(sessionId, 'admin-issue-167-task', commonArgs, true)).toEqual([
      '--resume',
      sessionId,
      ...commonArgs,
    ])
  })

  it('classifies worker run failures by provider so only limits fall back or defer', async () => {
    const outcome = {
      decision: 'blocked',
      iosFollowUp: { reason: '', required: false },
      questions: [],
      reason: 'Pirate Weather credentials are unavailable.',
      schemaVersion: 1,
      summary: 'Blocked on credentials.',
      visualEvidence: [],
    }
    const copilotSuccess = {
      exitCode: 0,
      stderr: '',
      stdout: JSON.stringify({ type: 'assistant.message', data: { content: JSON.stringify(outcome) } }),
    }
    expect(parseWorkerRunOutcome('copilot', copilotSuccess, '/log')).toMatchObject(outcome)
    const claudeLimited = {
      exitCode: 1,
      stderr: '',
      stdout: [
        { type: 'rate_limit_event', rate_limit_info: { status: 'rejected', resetsAt: 1790938800 } },
        { type: 'result', subtype: 'success', is_error: true, result: 'You\'ve hit your weekly limit' },
      ].map((event) => JSON.stringify(event)).join('\n'),
    }
    let limited: unknown
    try {
      parseWorkerRunOutcome('claude', claudeLimited, '/log')
    } catch (error) {
      limited = error
    }
    expect(limited).toBeInstanceOf(AdminIssueProviderLimitError)
    expect(limited).toMatchObject({
      provider: 'claude',
      limit: { kind: 'quota', retryAt: '2026-10-02T11:00:00.000Z' },
    })
    const copilotLimited = {
      exitCode: 1,
      stderr: '',
      stdout: JSON.stringify({ type: 'session.error', data: { errorType: 'rate_limit', statusCode: 429 } }),
    }
    expect(() => parseWorkerRunOutcome('copilot', copilotLimited, '/log'))
      .toThrow('Copilot CLI worker reported a rate limit')
    expect(() => parseWorkerRunOutcome('claude', { exitCode: 2, stderr: 'boom', stdout: '' }, '/log'))
      .toThrow('Claude Code worker failed with exit 2; see /log')
    const missing = await runCommand('admin-issue-missing-claude-binary', [], { allowFailure: true })
      .catch((error: unknown) => error)
    expect(isCommandSpawnFailure(missing)).toBe(true)
    const timedOut = await runCommand(process.execPath, ['-e', 'setTimeout(() => {}, 5000)'], {
      allowFailure: true,
      timeoutMs: 50,
    }).catch((error: unknown) => error)
    expect(isCommandSpawnFailure(timedOut)).toBe(false)
    expect(workerCommitTrailer({ receipts: { lastWorkerProvider: 'claude' } }))
      .toBe('Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>')
    expect(workerCommitTrailer({ receipts: {} }))
      .toBe('Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>')
  })

  it('reads the final Copilot assistant message and the Claude Code fallback result', () => {
    const copilot = [
      { type: 'assistant.message', data: { content: 'draft', toolRequests: [] } },
      { type: 'assistant.message', data: { content: '', toolRequests: [{ name: 'task' }] } },
      { type: 'assistant.message', data: { content: '{"decision":"blocked"}' } },
      { type: 'result', exitCode: 0, usage: { premiumRequests: 1 } },
    ].map((event) => JSON.stringify(event)).join('\n')
    expect(extractFinalAssistantResponse(copilot)).toBe('{"decision":"blocked"}')
    expect(() => extractFinalAssistantResponse(
      `${JSON.stringify({ type: 'result', exitCode: 0 })}\n`,
    )).toThrow('no final assistant message')

    const result = (fields: Record<string, unknown>) =>
      `${JSON.stringify({ type: 'system', subtype: 'init' })}\n${JSON.stringify({
        type: 'result', subtype: 'success', is_error: false, result: '{"decision":"blocked"}', ...fields,
      })}\n`
    expect(extractFinalAssistantResponse(result({}))).toBe('{"decision":"blocked"}')
    expect(() => extractFinalAssistantResponse(result({ is_error: true, subtype: 'error_max_turns' })))
      .toThrow('without a successful result')
  })

  it('summarizes the useful failing assertion instead of leading setup logs', () => {
    const setup = Array.from({ length: 250 }, (_, index) => `setup line ${index}`).join('\n')
    const summary = summarizeFailedCheckLogs(
      `${setup}\n\u001B[31mFAIL\u001B[0m DailyReportModal.test.tsx\nAssertionError: expected empty to be visible\nTest Files 1 failed`,
    )
    expect(summary).toContain('AssertionError: expected empty to be visible')
    expect(summary).toContain('Test Files 1 failed')
    expect(summary).not.toContain('\u001B')
    expect(summary).not.toContain('setup line 0')
  })

  it('validates bounded issue-scoped visual evidence from real image bytes', () => {
    const worktreePath = mkdtempSync(join(homedir(), '.admin-issue-controller-evidence-test-'))
    temporaryDirectories.push(worktreePath)
    const evidenceDirectory = join(worktreePath, 'artifacts/admin-issue-321')
    mkdirSync(evidenceDirectory, { recursive: true })
    const pngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WlO89sAAAAASUVORK5CYII=',
      'base64',
    )
    writeFileSync(join(evidenceDirectory, 'fixed.png'), pngBytes)
    const issue = record()
    issue.worktreePath = worktreePath
    const diff: AdminIssueDiffReceipt = {
      baseSha: 'a'.repeat(40),
      entryCount: 1,
      epoch: 'epoch-1',
      files: ['src/App.tsx'],
      generation: 1,
      headSha: 'b'.repeat(40),
      manifestSha256: '1'.repeat(64),
      mergeBaseSha: 'a'.repeat(40),
      revision: 1,
      treeSha: 'c'.repeat(40),
    }
    const drafts = [
      {
        alt: 'Fixed dashboard state',
        caption: 'Mock evidence: 393 by 852 phone viewport.',
        path: 'artifacts/admin-issue-321/fixed.png',
      },
    ]
    expect(collectVisualEvidenceReceipts(issue, diff, drafts)).toEqual([
      expect.objectContaining({
        diffManifestSha256: diff.manifestSha256,
        mediaType: 'image/png',
        path: drafts[0].path,
        sha256: expect.stringMatching(/^[a-f0-9]{64}$/),
        sizeBytes: pngBytes.length,
      }),
    ])
    expect(() => collectVisualEvidenceReceipts(issue, diff, [])).toThrow(
      'require one to four',
    )
    expect(() =>
      collectVisualEvidenceReceipts(
        issue,
        { ...diff, files: ['src/App.test.tsx'] },
        [],
      ),
    ).not.toThrow()

    writeFileSync(join(worktreePath, 'outside.png'), pngBytes)
    symlinkSync(join(worktreePath, 'outside.png'), join(evidenceDirectory, 'linked.png'))
    expect(() =>
      collectVisualEvidenceReceipts(issue, diff, [
        {
          alt: 'Linked image',
          caption: 'Mock evidence: linked file.',
          path: 'artifacts/admin-issue-321/linked.png',
        },
      ]),
    ).toThrow('non-symlink')

    writeFileSync(join(evidenceDirectory, 'invalid.png'), 'not an image')
    expect(() =>
      collectVisualEvidenceReceipts(issue, diff, [
        {
          alt: 'Invalid image',
          caption: 'Mock evidence: invalid bytes.',
          path: 'artifacts/admin-issue-321/invalid.png',
        },
      ]),
    ).toThrow('valid PNG, JPEG, or WebP')

    writeFileSync(join(evidenceDirectory, 'large.png'), pngBytes)
    truncateSync(join(evidenceDirectory, 'large.png'), 10 * 1024 * 1024 + 1)
    expect(() =>
      collectVisualEvidenceReceipts(issue, diff, [
        {
          alt: 'Large image',
          caption: 'Mock evidence: oversized file.',
          path: 'artifacts/admin-issue-321/large.png',
        },
      ]),
    ).toThrow('10485760 bytes')

    writeFileSync(join(evidenceDirectory, 'duplicate.png'), pngBytes)
    expect(() =>
      collectVisualEvidenceReceipts(issue, diff, [
        drafts[0],
        {
          alt: 'Duplicate dashboard state',
          caption: 'Mock evidence: duplicate bytes.',
          path: 'artifacts/admin-issue-321/duplicate.png',
        },
      ]),
    ).toThrow('duplicate images')

    mkdirSync(join(worktreePath, 'artifacts/admin-issue-999'), { recursive: true })
    writeFileSync(join(worktreePath, 'artifacts/admin-issue-999/fixed.png'), pngBytes)
    expect(() =>
      collectVisualEvidenceReceipts(issue, diff, [
        {
          alt: 'Wrong issue image',
          caption: 'Mock evidence: wrong issue path.',
          path: 'artifacts/admin-issue-999/fixed.png',
        },
      ]),
    ).toThrow('artifacts/admin-issue-321')
  })

  it('publishes exactly three research-only PNG mockups with pinned receipts and a clean outcome', async () => {
    const worktreePath = mkdtempSync(join(homedir(), '.admin-issue-research-mockups-test-'))
    temporaryDirectories.push(worktreePath)
    const researchDirectory = join(worktreePath, 'artifacts/admin-issue-242/research')
    mkdirSync(researchDirectory, { recursive: true, mode: 0o700 })
    const names = ['separate-scopes', 'session-only', 'prewash-lockout']
    const drafts = names.map((name, index) => {
      writeFileSync(join(researchDirectory, `${name}.png`), mockupPng(30 + index * 80))
      return {
        alt: `Option ${index + 1}: ${name}`,
        caption: `Mock evidence: option ${index + 1}, not an implemented control.`,
        path: `artifacts/admin-issue-242/research/${name}.png`,
      }
    })
    const issue = record()
    issue.issueNumber = 242
    issue.worktreePath = worktreePath
    issue.processedRevision = issue.inputRevision
    issue.receipts.researchOnlyScope = 'true'
    const outcome = parseWorkerOutcome(JSON.stringify({
      decision: 'needs_input',
      iosFollowUp: { reason: '', required: false },
      questions: [{
        options: ['Separate scopes', 'Session only', 'Pre-wash lockout'],
        question: 'Which control policy should a later implementation pursue?',
        recommendation: 'Separate scopes',
      }],
      schemaVersion: 1,
      summary: 'Three mockups compare the proposed controls without implementation.',
      visualEvidence: drafts,
    }))
    if (outcome.decision !== 'needs_input') throw new Error('Expected mockup question')
    expect(collectResearchMockupReceipts(issue, outcome.visualEvidence)).toHaveLength(3)
    const state = baselineAdminIssueState([], issue.createdAt)
    state.issues[issue.uid] = issue
    const persist = vi.fn(() => assertAdminIssueControllerState(state))
    const upload = vi.fn(async (_bytes: Buffer, name: string) => {
      expect(issue.researchMockups?.images.find((image) => image.path.endsWith(name))
        ?.uploadAttemptedAt).toBeDefined()
      return `https://github.com/user-attachments/assets/${name.slice(0, -4)}`
    })
    const uploaded = await publishResearchMockups(issue, outcome, upload, persist)
    expect(upload).toHaveBeenCalledTimes(3)
    expect(persist).toHaveBeenCalledTimes(7)
    expect(uploaded.map((image) => image.url)).toEqual(names.map((name) =>
      `https://github.com/user-attachments/assets/${name}`))
    const legacy = JSON.parse(JSON.stringify(state)) as { version: number }
    legacy.version = 2
    expect(() => migrateAdminIssueControllerState(legacy, issue.createdAt))
      .toThrow('researchMockups requires v3')
    const comment = formatQuestionsComment(issue.uid, issue.processedRevision, outcome, uploaded)
    expect(comment).toContain('## Research mockups (mock only; no implementation)')
    expect(comment).not.toContain('## Proposed fixed behavior')
    expect(comment.match(/!\[Option \d:/g)).toHaveLength(3)
    await publishResearchMockups(issue, outcome, upload, persist)
    expect(upload).toHaveBeenCalledTimes(3)
    expect(persist).toHaveBeenCalledTimes(7)
    issue.inputRevision = 2
    issue.processedRevision = 2
    const reused = await publishResearchMockups(issue, outcome, upload, persist)
    expect(reused.map((image) => image.url)).toEqual(uploaded.map((image) => image.url))
    expect(upload).toHaveBeenCalledTimes(3)
    expect(issue.researchMockups?.revision).toBe(2)
    expect(() => assertResearchOnlyOutcome(issue, outcome, [])).not.toThrow()
    expect(() => assertResearchOnlyOutcome(issue, outcome, ['src/pages/Changed.tsx']))
      .toThrow('must leave its assigned worktree clean')
    const implementationIssue = record()
    implementationIssue.issueNumber = 242
    implementationIssue.worktreePath = worktreePath
    implementationIssue.processedRevision = implementationIssue.inputRevision
    await expect(publishResearchMockups(implementationIssue, outcome, upload, persist))
      .rejects.toThrow('Only research-only workers')
    expect(upload).toHaveBeenCalledTimes(3)

    expect(() => collectResearchMockupReceipts(issue, [
      { ...drafts[0], path: 'artifacts/admin-issue-242/research/../escape.png' },
    ])).toThrow('inside artifacts/admin-issue-242/research/')
    expect(() => collectResearchMockupReceipts(issue, [
      { ...drafts[0], path: drafts[0].path.replace('242', '243') },
    ])).toThrow('inside artifacts/admin-issue-242/research/')
    writeFileSync(join(worktreePath, 'outside.png'), mockupPng(120))
    symlinkSync(join(worktreePath, 'outside.png'), join(researchDirectory, 'linked.png'))
    expect(() => collectResearchMockupReceipts(issue, [
      { ...drafts[0], path: 'artifacts/admin-issue-242/research/linked.png' },
    ])).toThrow('private regular file')
    writeFileSync(join(researchDirectory, 'duplicate.png'), mockupPng(30))
    expect(() => collectResearchMockupReceipts(issue, [
      drafts[0],
      { ...drafts[0], path: 'artifacts/admin-issue-242/research/duplicate.png' },
    ])).toThrow('duplicate images')
    writeFileSync(join(researchDirectory, 'invalid.png'), 'not a PNG')
    expect(() => collectResearchMockupReceipts(issue, [
      { ...drafts[0], path: 'artifacts/admin-issue-242/research/invalid.png' },
    ])).toThrow('valid PNG')
    writeFileSync(join(researchDirectory, 'oversized.png'), mockupPng(100))
    truncateSync(join(researchDirectory, 'oversized.png'), 10 * 1024 * 1024 + 1)
    expect(() => collectResearchMockupReceipts(issue, [
      { ...drafts[0], path: 'artifacts/admin-issue-242/research/oversized.png' },
    ])).toThrow('image size limit')
    writeFileSync(join(researchDirectory, `${names[0]}.png`), mockupPng(32))
    expect(() => collectResearchMockupReceipts(issue, drafts, uploaded))
      .toThrow('changed after its receipt')

    const unknown = record()
    unknown.issueNumber = 242
    unknown.worktreePath = worktreePath
    unknown.processedRevision = unknown.inputRevision
    unknown.receipts.researchOnlyScope = 'true'
    const failedUpload = vi.fn(async () => { throw new Error('Interrupted GitHub upload') })
    await expect(publishResearchMockups(unknown, {
      ...outcome, visualEvidence: [drafts[1]],
    }, failedUpload, () => {})).rejects.toThrow('Interrupted GitHub upload')
    expect(unknown.researchMockups?.images[0].uploadAttemptedAt).toBeDefined()
    await expect(publishResearchMockups(unknown, {
      ...outcome, visualEvidence: [drafts[1]],
    }, failedUpload, () => {})).rejects.toThrow('upload outcome is unknown')
    unknown.inputRevision = 2
    unknown.processedRevision = 2
    await expect(publishResearchMockups(unknown, {
      ...outcome, visualEvidence: [drafts[1]],
    }, failedUpload, () => {})).rejects.toThrow('upload outcome is unknown')
    expect(failedUpload).toHaveBeenCalledTimes(1)
    expect(() => beginAdminIssueGeneration(unknown, issue.createdAt))
      .toThrow('upload outcome is unknown')
    expect(() => assertAdminIssueControllerState({
      ...state,
      issues: { [issue.uid]: {
        ...issue,
        researchMockups: { ...issue.researchMockups, images: [{
          ...uploaded[0],
          path: 'artifacts/admin-issue-242/research/../escape.png',
        }] },
      } },
    })).toThrow('private research directory')
  })

  it('blocks a dirty research worktree before uploading mockups or posting a decision', async () => {
    const { root } = workerExtensionFixture()
    rmSync(join(root, '.env.development'))
    const researchDirectory = join(root, 'artifacts/admin-issue-242/research')
    mkdirSync(researchDirectory, { recursive: true, mode: 0o700 })
    const draft = {
      alt: 'Separate control scopes',
      caption: 'Mock evidence: separate room and dock controls.',
      path: 'artifacts/admin-issue-242/research/separate-scopes.png',
    }
    writeFileSync(join(root, draft.path), mockupPng(42))
    const issue = record()
    issue.issueNumber = 242
    issue.worktreePath = root
    issue.receipts.researchOnlyScope = 'true'
    issue.processedRevision = issue.inputRevision
    issue.phase = 'researching'
    const outcome = parseWorkerOutcome(JSON.stringify({
      decision: 'needs_input',
      iosFollowUp: { reason: '', required: false },
      questions: [{
        options: ['Separate scopes', 'Conservative session-only controls'],
        question: 'Which control policy should be implemented later?',
      }],
      schemaVersion: 1,
      summary: 'The requested mockups compare the proposed controls.',
      visualEvidence: [draft],
    }))
    if (outcome.decision !== 'needs_input') throw new Error('Expected a research-only question')
    expect(await changedFiles(root)).toEqual([])
    const upload = vi.fn(async () => 'https://github.com/user-attachments/assets/separate-scopes')
    const receiptPersist = vi.fn()
    const publish = vi.fn(async () =>
      await publishResearchMockups(issue, outcome, upload, receiptPersist))
    const decisionComment = vi.fn(async (mockups: Awaited<ReturnType<typeof publish>>) => {
      expect(formatQuestionsComment(issue.uid, issue.processedRevision, outcome, mockups))
        .toContain('## Research mockups (mock only; no implementation)')
    })
    const block = vi.fn(async () => {})
    const persist = vi.fn()
    const effects = {
      block,
      changedFiles,
      persist,
      postDecision: decisionComment,
      publishMockups: publish,
    }

    writeFileSync(join(root, 'src/locked.txt'), 'dirty tracked source\n')
    expect(await changedFiles(root)).toContain('src/locked.txt')
    await handleResearchOnlyQuestion(issue, outcome, effects)
    expect(block).toHaveBeenCalledWith('Research-only issue must leave its assigned worktree clean')
    expect(publish).not.toHaveBeenCalled()
    expect(upload).not.toHaveBeenCalled()
    expect(receiptPersist).not.toHaveBeenCalled()
    expect(decisionComment).not.toHaveBeenCalled()
    expect(issue.researchMockups).toBeUndefined()

    writeFileSync(join(root, 'src/locked.txt'), 'immutable\n')
    expect(await changedFiles(root)).toEqual([])
    await handleResearchOnlyQuestion(issue, outcome, effects)
    expect(publish).toHaveBeenCalledTimes(1)
    expect(upload).toHaveBeenCalledTimes(1)
    expect(decisionComment).toHaveBeenCalledTimes(1)
    expect(issue.phase).toBe('awaiting-user')

    issue.phase = 'researching'
    issue.inputRevision += 1
    publish.mockClear()
    decisionComment.mockClear()
    await handleResearchOnlyQuestion(issue, outcome, effects)
    expect(issue.phase).toBe('queued')
    expect(publish).not.toHaveBeenCalled()
    expect(decisionComment).not.toHaveBeenCalled()
  })

  it('requires published images in both the pull request and issue update', () => {
    const issue = record()
    authorizeRecord(issue)
    if (issue.provenance.kind !== 'active' || !issue.provenance.candidate?.visualEvidence) {
      throw new Error('Expected authorized visual evidence')
    }
    const evidence = issue.provenance.candidate.visualEvidence
    const body = pullRequestBodyWithVisualEvidence('Implements the fix.', evidence)
    expect(body).toContain('## Proposed fixed behavior')
    expect(body).toContain(evidence[0].url)
    expect(() => assertPullRequestContainsVisualEvidence(issue, { body })).not.toThrow()
    expect(() =>
      assertPullRequestContainsVisualEvidence(issue, { body: 'Implements the fix.' }),
    ).toThrow('missing the proposed fixed-behavior section')
    expect(() =>
      assertPullRequestContainsVisualEvidence(issue, {
        body: body.replace('![Fixed dashboard spacing]', '[Fixed dashboard spacing]'),
      }),
    ).toThrow('missing proposed fixed-behavior image')
    const issueComment = [
      '## Pull request opened',
      formatVisualEvidenceMarkdown(evidence),
    ].join('\n\n')
    expect(() =>
      assertIssueCommentBodyContainsVisualEvidence(issue, issueComment),
    ).not.toThrow()
    expect(() =>
      assertIssueCommentBodyContainsVisualEvidence(
        issue,
        issueComment.replace('![Fixed dashboard spacing]', '[Fixed dashboard spacing]'),
      ),
    ).toThrow('GitHub issue update is missing proposed fixed-behavior image')
    expect(() =>
      assertIssueCommentBodyContainsVisualEvidence(issue, '## Pull request opened'),
    ).toThrow('missing the proposed fixed-behavior section')
    expect(() => assertCandidateVisualEvidence(issue, true)).not.toThrow()
    issue.provenance.candidate.visualEvidence = []
    expect(() => assertCandidateVisualEvidence(issue, true)).toThrow(
      'has no proposed fixed-behavior images',
    )
  })

  it('verifies the prior PR candidate while a newer issue revision is being prepared', () => {
    const issue = record()
    authorizeRecord(issue)
    if (issue.provenance.kind !== 'active' || !issue.provenance.candidate?.visualEvidence) {
      throw new Error('Expected authorized visual evidence')
    }
    const previousCandidate = issue.provenance.candidate
    const body = pullRequestBodyWithVisualEvidence(
      'Implements the previous candidate.',
      previousCandidate.visualEvidence,
    )

    appendIssueInput(issue, {
      body: 'Move the Upcoming heading into the scrollable body.',
      createdAt: '2026-09-20T12:06:00.000Z',
      externalId: 'comment:2',
      source: 'issue-comment',
    })
    markIssueInputsProcessed(issue, issue.inputRevision, '2026-09-20T12:07:00.000Z')

    expect(() => assertPullRequestContainsVisualEvidence(issue, { body })).toThrow(
      'Provenance revision does not match issue',
    )
    expect(() =>
      assertPullRequestContainsVisualEvidence(issue, { body }, previousCandidate),
    ).not.toThrow()
    expect(() =>
      assertPullRequestContainsVisualEvidence(
        issue,
        { body: body.replace('![Fixed dashboard spacing]', '[Fixed dashboard spacing]') },
        previousCandidate,
      ),
    ).toThrow('missing proposed fixed-behavior image')
  })

  it('defers only the image block while a synchronized candidate awaits fresh evidence', () => {
    const issue = record()
    authorizeRecord(issue)
    if (issue.provenance.kind !== 'active' || !issue.provenance.candidate) {
      throw new Error('Expected authorized candidate')
    }
    expect(shouldVerifyExistingPullRequestVisualEvidence(issue.provenance.candidate)).toBe(true)
    issue.provenance.candidate.visualEvidence = []
    expect(shouldVerifyExistingPullRequestVisualEvidence(issue.provenance.candidate)).toBe(false)
    issue.provenance.candidate.diff.files = ['docs/admin-issue-controller.md']
    expect(shouldVerifyExistingPullRequestVisualEvidence(issue.provenance.candidate)).toBe(true)
  })

  it('recognizes only GitHub repository remotes', () => {
    expect(githubRepositoryFromRemote('https://github.com/SFenton/ha-sfenton-react-dash.git')).toBe(
      'SFenton/ha-sfenton-react-dash',
    )
    expect(githubRepositoryFromRemote('git@github.com:SFenton/ha-sfenton-react-dash.git')).toBe(
      'SFenton/ha-sfenton-react-dash',
    )
    expect(githubRepositoryFromRemote('ssh://git@github.com/SFenton/ha-sfenton-react-dash.git')).toBe(
      'SFenton/ha-sfenton-react-dash',
    )
    expect(githubRepositoryFromRemote('https://example.test/SFenton/ha-sfenton-react-dash.git')).toBeUndefined()
  })

  it('authorizes the complete committed diff and detects dirty worktrees', async () => {
    const repositoryPath = mkdtempSync(join(homedir(), '.admin-issue-controller-git-test-'))
    temporaryDirectories.push(repositoryPath)
    const git = (...args: string[]) =>
      execFileSync('git', args, { cwd: repositoryPath, encoding: 'utf8' }).trim()
    git('init', '--initial-branch=master')
    git('config', 'user.name', 'Admin Issue Controller Test')
    git('config', 'user.email', 'controller-test@example.invalid')
    mkdirSync(join(repositoryPath, 'src'))
    writeFileSync(join(repositoryPath, 'src/fixture.ts'), 'export const value = 1\n')
    git('add', 'src/fixture.ts')
    git('commit', '-m', 'Base')
    const baseSha = git('rev-parse', 'HEAD')
    git('switch', '-c', 'copilot/admin-todo-321-g1-fix')
    writeFileSync(join(repositoryPath, 'src/fixture.ts'), 'export const value = 2\n')
    mkdirSync(join(repositoryPath, 'e2e'))
    writeFileSync(join(repositoryPath, 'e2e/fixture.spec.ts'), 'export {}\n')
    git('add', '--all')
    git('commit', '-m', 'Fix')
    const headSha = git('rev-parse', 'HEAD')
    const issue = record()
    issue.branch = 'copilot/admin-todo-321-g1-fix'
    issue.worktreePath = repositoryPath
    issue.processedRevision = 1
    issue.provenance = {
      epoch: 'epoch-1',
      generation: 1,
      kind: 'active',
      preparedBaseSha: baseSha,
      resyncAttempts: 0,
      revision: 1,
    }

    const receipt = await createCommittedDiffReceipt(issue, baseSha, headSha)
    expect(receipt).toMatchObject({
      baseSha,
      entryCount: 2,
      files: ['e2e/fixture.spec.ts', 'src/fixture.ts'],
      headSha,
      mergeBaseSha: baseSha,
    })
    expect(receipt.manifestSha256).toMatch(/^[a-f0-9]{64}$/)

    expect(await readWorktreeSnapshot(repositoryPath)).toMatchObject({
      branch: issue.branch,
      gitOperations: [],
      headSha,
      status: '',
    })
    writeFileSync(join(repositoryPath, 'src/fixture.ts'), 'export const value = 3\n')
    expect((await readWorktreeSnapshot(repositoryPath)).status).not.toBe('')

    git('checkout', '--', 'src/fixture.ts')
    writeFileSync(join(repositoryPath, 'package.json'), '{}\n')
    git('add', 'package.json')
    git('commit', '-m', 'Protected change')
    await expect(
      createCommittedDiffReceipt(issue, baseSha, git('rev-parse', 'HEAD')),
    ).rejects.toThrow('protected path')
  })

  it('synchronizes a clean stale candidate with a normal merge and fresh validation', async () => {
    const root = mkdtempSync(join(homedir(), '.admin-issue-controller-sync-test-'))
    temporaryDirectories.push(root)
    const remotePath = join(root, 'origin.git')
    const repositoryPath = join(root, 'repository')
    execFileSync('git', ['init', '--bare', remotePath])
    mkdirSync(repositoryPath)
    const git = (...args: string[]) =>
      execFileSync('git', args, { cwd: repositoryPath, encoding: 'utf8' }).trim()
    git('init', '--initial-branch=master')
    git('config', 'user.name', 'Admin Issue Controller Test')
    git('config', 'user.email', 'controller-test@example.invalid')
    git('remote', 'add', 'origin', remotePath)
    mkdirSync(join(repositoryPath, 'src'))
    writeFileSync(join(repositoryPath, 'src/base.ts'), 'export const base = 1\n')
    git('add', '--all')
    git('commit', '-m', 'Base')
    git('push', '--set-upstream', 'origin', 'master')
    const baseSha = git('rev-parse', 'HEAD')

    const branch = 'copilot/admin-todo-321-g1-fix'
    git('switch', '-c', branch)
    writeFileSync(join(repositoryPath, 'src/task.ts'), 'export const task = true\n')
    git('add', '--all')
    git('commit', '-m', 'Task')
    git('push', '--set-upstream', 'origin', branch)
    const candidateHead = git('rev-parse', 'HEAD')

    const issue = record()
    issue.branch = branch
    issue.worktreePath = repositoryPath
    issue.processedRevision = 1
    issue.provenance = {
      epoch: 'epoch-sync',
      generation: 1,
      kind: 'active',
      preparedBaseSha: baseSha,
      resyncAttempts: 0,
      revision: 1,
    }
    const candidateDiff = await createCommittedDiffReceipt(issue, baseSha, candidateHead)
    issue.provenance.candidate = {
      diff: candidateDiff,
      expectedRemoteHeadSha: candidateHead,
      headSha: candidateHead,
      targetBaseSha: baseSha,
      treeSha: candidateDiff.treeSha,
      validation: validationReceipt(issue, candidateDiff),
    }

    git('switch', 'master')
    writeFileSync(join(repositoryPath, 'src/base.ts'), 'export const base = 2\n')
    git('commit', '-am', 'Advance master')
    git('push', 'origin', 'master')
    const advancedBaseSha = git('rev-parse', 'HEAD')
    git('switch', branch)

    const state = controllerState(issue)
    const config = {
      repository: 'SFenton/ha-sfenton-react-dash',
      repositoryPath,
      stateDirectory: join(root, 'state'),
    } as Parameters<typeof synchronizeCandidateBase>[0]
    issue.provenance.resyncAttempts = 2
    await expect(
      synchronizeCandidateBase(config, state, issue, advancedBaseSha),
    ).rejects.toThrow('advanced more than 2 times')
    issue.provenance.resyncAttempts = 0

    git('switch', 'master')
    await expect(
      synchronizeCandidateBase(config, state, issue, advancedBaseSha),
    ).rejects.toThrow('expected')
    git('switch', branch)

    writeFileSync(join(repositoryPath, 'src/task.ts'), 'export const task = false\n')
    await expect(
      synchronizeCandidateBase(config, state, issue, advancedBaseSha),
    ).rejects.toThrow('must remain clean')
    git('checkout', '--', 'src/task.ts')

    await expect(
      synchronizeCandidateBase(
        config,
        state,
        issue,
        advancedBaseSha,
        async (_config, candidateIssue, candidate) =>
          validationReceipt(candidateIssue, candidate.diff),
      ),
    ).resolves.toBe(true)

    if (issue.provenance.kind !== 'active' || !issue.provenance.candidate) {
      throw new Error('Expected synchronized candidate')
    }
    const synchronized = issue.provenance.candidate
    expect(synchronized.headSha).not.toBe(candidateHead)
    expect(synchronized.targetBaseSha).toBe(advancedBaseSha)
    expect(synchronized.diff.files).toEqual(['src/task.ts'])
    expect(synchronized.validation?.headSha).toBe(synchronized.headSha)
    expect(synchronized.publishedHeadSha).toBe(synchronized.headSha)
    expect(synchronized.pushAttempted).toBe(true)
    expect(issue.provenance.resyncAttempts).toBe(1)
    expect(issue.provenance.transition).toBeUndefined()
    expect(git('ls-remote', '--heads', 'origin', `refs/heads/${branch}`).split(/\s+/)[0]).toBe(
      synchronized.headSha,
    )
    expect(git('rev-list', '--parents', '-n', '1', synchronized.headSha).split(/\s+/)).toEqual([
      synchronized.headSha,
      candidateHead,
      advancedBaseSha,
    ])

    git('switch', 'master')
    writeFileSync(join(repositoryPath, 'src/base-two.ts'), 'export const next = true\n')
    git('add', '--all')
    git('commit', '-m', 'Advance master again')
    git('push', 'origin', 'master')
    const secondBaseSha = git('rev-parse', 'HEAD')
    git('switch', branch)
    issue.provenance.resyncAttempts = 2
    issue.provenance.transition = {
      attempt: 2,
      epoch: issue.provenance.epoch,
      expectedRemoteHeadSha: synchronized.headSha,
      fromBaseSha: synchronized.targetBaseSha,
      fromHeadSha: synchronized.headSha,
      fromTreeSha: synchronized.treeSha,
      generation: issue.generation,
      id: 'transition-with-unpersisted-target',
      revision: issue.processedRevision,
      stage: 'intent',
      startedAt: '2026-09-20T12:06:00.000Z',
      targetBaseSha: secondBaseSha,
    }
    git('merge', '--no-ff', '--no-edit', secondBaseSha)
    await expect(
      synchronizeCandidateBase(config, state, issue),
    ).rejects.toThrow('before the target SHA was persisted')
    expect(issue.provenance.quarantine?.reason).toContain('Local head changed')
  })

  it('aborts a conflicted base synchronization and preserves the prior candidate', async () => {
    const root = mkdtempSync(join(homedir(), '.admin-issue-controller-conflict-test-'))
    temporaryDirectories.push(root)
    const remotePath = join(root, 'origin.git')
    const repositoryPath = join(root, 'repository')
    execFileSync('git', ['init', '--bare', remotePath])
    mkdirSync(repositoryPath)
    const git = (...args: string[]) =>
      execFileSync('git', args, { cwd: repositoryPath, encoding: 'utf8' }).trim()
    git('init', '--initial-branch=master')
    git('config', 'user.name', 'Admin Issue Controller Test')
    git('config', 'user.email', 'controller-test@example.invalid')
    git('remote', 'add', 'origin', remotePath)
    mkdirSync(join(repositoryPath, 'src'))
    writeFileSync(join(repositoryPath, 'src/shared.ts'), 'export const value = 1\n')
    git('add', '--all')
    git('commit', '-m', 'Base')
    git('push', '--set-upstream', 'origin', 'master')
    const baseSha = git('rev-parse', 'HEAD')

    const branch = 'copilot/admin-todo-321-g1-conflict'
    git('switch', '-c', branch)
    writeFileSync(join(repositoryPath, 'src/shared.ts'), 'export const value = 2\n')
    git('commit', '-am', 'Task')
    git('push', '--set-upstream', 'origin', branch)
    const candidateHead = git('rev-parse', 'HEAD')

    const issue = record()
    issue.branch = branch
    issue.worktreePath = repositoryPath
    issue.processedRevision = 1
    issue.provenance = {
      epoch: 'epoch-conflict',
      generation: 1,
      kind: 'active',
      preparedBaseSha: baseSha,
      resyncAttempts: 0,
      revision: 1,
    }
    const candidateDiff = await createCommittedDiffReceipt(issue, baseSha, candidateHead)
    issue.provenance.candidate = {
      diff: candidateDiff,
      expectedRemoteHeadSha: candidateHead,
      headSha: candidateHead,
      targetBaseSha: baseSha,
      treeSha: candidateDiff.treeSha,
      validation: validationReceipt(issue, candidateDiff),
    }

    git('switch', 'master')
    writeFileSync(join(repositoryPath, 'src/shared.ts'), 'export const value = 3\n')
    git('commit', '-am', 'Conflicting master')
    git('push', 'origin', 'master')
    const advancedBaseSha = git('rev-parse', 'HEAD')
    git('switch', branch)

    const state = controllerState(issue)
    const config = {
      repository: 'SFenton/ha-sfenton-react-dash',
      repositoryPath,
      stateDirectory: join(root, 'state'),
    } as Parameters<typeof synchronizeCandidateBase>[0]
    await expect(
      synchronizeCandidateBase(
        config,
        state,
        issue,
        advancedBaseSha,
        async (_config, candidateIssue, candidate) =>
          validationReceipt(candidateIssue, candidate.diff),
      ),
    ).rejects.toThrow('prior candidate was restored')
    expect(await readWorktreeSnapshot(repositoryPath)).toMatchObject({
      gitOperations: [],
      headSha: candidateHead,
      status: '',
    })
    if (issue.provenance.kind !== 'active') throw new Error('Expected active provenance')
    expect(issue.provenance.transition?.stage).toBe('aborted')
    expect(issue.provenance.transition?.diagnostics?.unmergedPaths).toEqual(['src/shared.ts'])
  })

  it('requires exact repository, branch, base, and head PR identity', () => {
    const pullRequest = {
      base: {
        ref: 'master',
        repo: { full_name: 'SFenton/ha-sfenton-react-dash' },
      },
      head: {
        ref: 'copilot/admin-todo-321-g1-fix',
        repo: { full_name: 'SFenton/ha-sfenton-react-dash' },
        sha: 'b'.repeat(40),
      },
      html_url: 'https://github.com/SFenton/ha-sfenton-react-dash/pull/400',
      merge_commit_sha: null,
      merged_at: null,
      number: 400,
      state: 'open' as const,
    }
    expect(() =>
      assertPullRequestBinding(
        'SFenton/ha-sfenton-react-dash',
        'copilot/admin-todo-321-g1-fix',
        pullRequest,
        'b'.repeat(40),
      ),
    ).not.toThrow()
    expect(() =>
      assertPullRequestBinding(
        'SFenton/ha-sfenton-react-dash',
        'copilot/admin-todo-321-g1-fix',
        {
          ...pullRequest,
          head: { ...pullRequest.head, sha: 'c'.repeat(40) },
        },
        'b'.repeat(40),
      ),
    ).toThrow('does not match authorized candidate')
    expect(() =>
      assertPullRequestBinding(
        'SFenton/ha-sfenton-react-dash',
        'copilot/admin-todo-321-g1-fix',
        {
          ...pullRequest,
          base: { ...pullRequest.base, ref: 'other' },
        },
        'b'.repeat(40),
      ),
    ).toThrow('expected master')
  })

  it('allows only the exact prior head while GitHub propagates a pushed PR update', () => {
    const priorHeadSha = 'b'.repeat(40)
    const candidateHeadSha = 'c'.repeat(40)
    const pullRequest = {
      base: {
        ref: 'master',
        repo: { full_name: 'SFenton/ha-sfenton-react-dash' },
      },
      head: {
        ref: 'copilot/admin-todo-321-g1-fix',
        repo: { full_name: 'SFenton/ha-sfenton-react-dash' },
        sha: priorHeadSha,
      },
      html_url: 'https://github.com/SFenton/ha-sfenton-react-dash/pull/400',
      merge_commit_sha: null,
      merged_at: null,
      number: 400,
      state: 'open' as const,
    }

    expect(
      classifyPullRequestHead(
        'SFenton/ha-sfenton-react-dash',
        'copilot/admin-todo-321-g1-fix',
        pullRequest,
        candidateHeadSha,
        priorHeadSha,
      ),
    ).toBe('stale')
    expect(
      classifyPullRequestHead(
        'SFenton/ha-sfenton-react-dash',
        'copilot/admin-todo-321-g1-fix',
        { ...pullRequest, head: { ...pullRequest.head, sha: candidateHeadSha } },
        candidateHeadSha,
        priorHeadSha,
      ),
    ).toBe('current')
    expect(() =>
      classifyPullRequestHead(
        'SFenton/ha-sfenton-react-dash',
        'copilot/admin-todo-321-g1-fix',
        { ...pullRequest, head: { ...pullRequest.head, sha: 'd'.repeat(40) } },
        candidateHeadSha,
        priorHeadSha,
      ),
    ).toThrow('does not match authorized candidate')
  })

  it('recovers a journaled nonterminal transition without a new issue revision', () => {
    const issue = record()
    issue.phase = 'blocked'
    issue.provenance = {
      epoch: 'epoch-recovery',
      generation: issue.generation,
      kind: 'active',
      preparedBaseSha: 'a'.repeat(40),
      resyncAttempts: 1,
      revision: issue.inputRevision,
      transition: {
        attempt: 1,
        epoch: 'epoch-recovery',
        fromBaseSha: 'a'.repeat(40),
        fromHeadSha: 'b'.repeat(40),
        fromTreeSha: 'c'.repeat(40),
        generation: issue.generation,
        id: 'transition-recovery',
        revision: issue.inputRevision,
        stage: 'pushed',
        startedAt: '2026-09-20T12:05:00.000Z',
        targetBaseSha: 'd'.repeat(40),
        toHeadSha: 'e'.repeat(40),
        toTreeSha: 'f'.repeat(40),
      },
    }
    expect(hasRecoverableTransition(issue)).toBe(true)
    if (issue.provenance.kind !== 'active' || !issue.provenance.transition) {
      throw new Error('Expected active transition')
    }
    issue.provenance.transition.stage = 'failed'
    expect(hasRecoverableTransition(issue)).toBe(false)
  })

  it('reauthorizes an unchanged clean candidate for a newer processed revision', async () => {
    const root = mkdtempSync(join(homedir(), '.admin-issue-controller-reauthorize-test-'))
    temporaryDirectories.push(root)
    const repositoryPath = join(root, 'repository')
    mkdirSync(repositoryPath)
    const git = (...args: string[]) =>
      execFileSync('git', args, { cwd: repositoryPath, encoding: 'utf8' }).trim()
    git('init', '--initial-branch=master')
    git('config', 'user.name', 'Admin Issue Controller Test')
    git('config', 'user.email', 'controller-test@example.invalid')
    mkdirSync(join(repositoryPath, 'src'))
    writeFileSync(join(repositoryPath, 'src/fixture.ts'), 'export const value = 1\n')
    git('add', '--all')
    git('commit', '-m', 'Base')
    const baseSha = git('rev-parse', 'HEAD')
    const branch = 'copilot/admin-todo-321-g1-fix'
    git('switch', '-c', branch)
    writeFileSync(join(repositoryPath, 'src/fixture.ts'), 'export const value = 2\n')
    git('commit', '-am', 'Fix')
    const headSha = git('rev-parse', 'HEAD')

    const issue = record()
    issue.branch = branch
    issue.worktreePath = repositoryPath
    issue.provenance = {
      epoch: 'epoch-reauthorize',
      generation: issue.generation,
      kind: 'active',
      preparedBaseSha: baseSha,
      resyncAttempts: 0,
      revision: 1,
    }
    const originalDiff = await createCommittedDiffReceipt(issue, baseSha, headSha)
    issue.provenance.candidate = {
      checks: {
        epoch: issue.provenance.epoch,
        generation: issue.generation,
        headSha,
        observedAt: '2026-09-20T12:04:00.000Z',
        requiredSetSha256: '3'.repeat(64),
        revision: 1,
        runs: [],
      },
      diff: originalDiff,
      headSha,
      targetBaseSha: baseSha,
      treeSha: originalDiff.treeSha,
      validation: validationReceipt(issue, originalDiff),
      publishedHeadSha: headSha,
      pushAttempted: true,
      visualEvidence: [
        {
          alt: 'Previous image',
          caption: 'Mock evidence: previous candidate.',
          diffManifestSha256: originalDiff.manifestSha256,
          mediaType: 'image/png',
          path: 'artifacts/admin-issue-321/fixed.png',
          sha256: '5'.repeat(64),
          sizeBytes: 123,
          url: 'https://github.com/user-attachments/assets/11111111-1111-1111-1111-111111111111',
        },
      ],
    }
    appendIssueInput(issue, {
      body: 'Retry the same validated candidate.',
      createdAt: '2026-09-20T12:05:00.000Z',
      externalId: 'comment:retry',
      source: 'issue-comment',
    })
    markIssueInputsProcessed(issue, issue.inputRevision, '2026-09-20T12:06:00.000Z')
    const state = controllerState(issue)
    const candidate = await prepareCommittedCandidate(
      {
        repositoryPath,
        stateDirectory: join(root, 'state'),
      } as Parameters<typeof prepareCommittedCandidate>[0],
      state,
      issue,
      {
        changeSummary: ['Preserved the existing candidate.'],
        decision: 'ready_for_pr',
        iosFollowUp: { reason: '', required: false },
        pr: { body: 'Preserved candidate.', title: 'Preserve candidate' },
        questions: [],
        review: { approved: true, findings: [] },
        schemaVersion: 1,
        summary: 'Preserved candidate.',
        tests: [{ command: 'test validation', result: 'passed' }],
        visualChange: {
          reason: 'The existing candidate retains its already-published visual evidence.',
          required: false,
        },
        visualEvidence: [],
      },
    )

    expect(candidate.headSha).toBe(headSha)
    expect(candidate.diff.revision).toBe(2)
    expect(candidate.diff.manifestSha256).toBe(originalDiff.manifestSha256)
    expect(candidate.validation).toBeUndefined()
    expect(candidate.checks).toBeUndefined()
    expect(candidate.visualEvidence).toBeUndefined()
    expect(candidate.publishedHeadSha).toBe(headSha)
    expect(candidate.pushAttempted).toBe(true)
    if (issue.provenance.kind !== 'active') throw new Error('Expected active provenance')
    expect(issue.provenance.revision).toBe(2)
  })

  it('publishes a repaired candidate when the prior validation failed before any push', async () => {
    const fixture = await publicationFixture()
    const { branch, config, first, git, issue, root, state } = fixture
    expect(first.validation).toBeUndefined()
    expect(first.pushAttempted).toBe(false)
    expect(git('ls-remote', '--heads', 'origin', `refs/heads/${branch}`)).toBe('')

    const repair = await replaceCandidate(fixture, 3)
    expect(repair.expectedRemoteHeadSha).toBeUndefined()
    expect(repair.pushAttempted).toBe(false)
    repair.validation = validationReceipt(issue, repair.diff)
    await pushCandidate(config, state, issue)

    expect(git('ls-remote', '--heads', 'origin', `refs/heads/${branch}`).split(/\s+/)[0]).toBe(
      repair.headSha,
    )
    expect(repair.publishedHeadSha).toBe(repair.headSha)
    expect(repair.pushAttempted).toBe(true)
    expect(JSON.parse(readFileSync(join(root, 'state', 'state.json'), 'utf8'))).toMatchObject({
      issues: {
        [issue.uid]: {
          provenance: { candidate: { publishedHeadSha: repair.headSha, pushAttempted: true } },
        },
      },
    })
    expect(() => assertAdminIssueControllerState(state)).not.toThrow()
  })

  it('inherits only the verified published head and rejects deletion before another push', async () => {
    const fixture = await publicationFixture()
    const { branch, config, first, git, issue, state } = fixture
    first.validation = validationReceipt(issue, first.diff)
    await pushCandidate(config, state, issue)
    expect(first.publishedHeadSha).toBe(first.headSha)

    const replacement = await replaceCandidate(fixture, 3)
    expect(replacement.expectedRemoteHeadSha).toBe(first.headSha)
    replacement.validation = validationReceipt(issue, replacement.diff)
    await pushCandidate(config, state, issue)
    expect(replacement.publishedHeadSha).toBe(replacement.headSha)

    const third = await replaceCandidate(fixture, 4)
    expect(third.expectedRemoteHeadSha).toBe(replacement.headSha)
    third.validation = validationReceipt(issue, third.diff)
    git('push', 'origin', '--delete', branch)
    await expect(pushCandidate(config, state, issue)).rejects.toThrow(
      `Remote branch ${branch} is absent, expected ${replacement.headSha}`,
    )
    expect(git('ls-remote', '--heads', 'origin', `refs/heads/${branch}`)).toBe('')
  })

  it('rejects an unexpected existing remote branch and a divergent published branch', async () => {
    const unexpected = await publicationFixture()
    unexpected.first.validation = validationReceipt(unexpected.issue, unexpected.first.diff)
    unexpected.git('push', 'origin', `${unexpected.baseSha}:refs/heads/${unexpected.branch}`)
    await expect(
      pushCandidate(unexpected.config, unexpected.state, unexpected.issue),
    ).rejects.toThrow(`expected absent`)

    const divergent = await publicationFixture()
    const { branch, config, first, git, issue, repositoryPath, state } = divergent
    first.validation = validationReceipt(issue, first.diff)
    await pushCandidate(config, state, issue)
    git('switch', '-c', 'external-update')
    writeFileSync(join(repositoryPath, 'src/external.ts'), 'export const external = true\n')
    git('add', '--all')
    git('commit', '-m', 'External update')
    git('push', 'origin', `HEAD:refs/heads/${branch}`)
    const externalHead = git('rev-parse', 'HEAD')
    git('switch', branch)
    const replacement = await replaceCandidate(divergent, 3)
    replacement.validation = validationReceipt(issue, replacement.diff)
    await expect(pushCandidate(config, state, issue)).rejects.toThrow(
      `Remote branch ${branch} is ${externalHead}, expected ${first.headSha}`,
    )
    expect(git('ls-remote', '--heads', 'origin', `refs/heads/${branch}`).split(/\s+/)[0]).toBe(
      externalHead,
    )
  })

  it('fails closed on ambiguous legacy publication and propagates remote read errors', async () => {
    const legacy = await publicationFixture()
    legacy.first.validation = validationReceipt(legacy.issue, legacy.first.diff)
    delete legacy.first.pushAttempted
    await expect(replaceCandidate(legacy, 3)).rejects.toThrow('Publication of previous candidate')
    expect(legacy.git('rev-parse', 'HEAD')).toBe(legacy.first.headSha)

    const failedRead = await publicationFixture()
    failedRead.first.validation = validationReceipt(failedRead.issue, failedRead.first.diff)
    failedRead.git('remote', 'set-url', 'origin', join(failedRead.root, 'missing.git'))
    await expect(
      pushCandidate(failedRead.config, failedRead.state, failedRead.issue),
    ).rejects.toThrow('git ls-remote --heads origin')
    expect(failedRead.first.pushAttempted).toBe(false)
    if (failedRead.issue.provenance.kind !== 'active') throw new Error('Expected active provenance')
    expect(failedRead.issue.provenance.quarantine).toBeUndefined()
  })

  it('confirms an interrupted push only when the remote has the exact candidate head', async () => {
    const confirmed = await publicationFixture()
    confirmed.first.validation = validationReceipt(confirmed.issue, confirmed.first.diff)
    confirmed.first.pushAttempted = true
    confirmed.git('push', '--set-upstream', 'origin', confirmed.branch)
    await pushCandidate(confirmed.config, confirmed.state, confirmed.issue)
    expect(confirmed.first.publishedHeadSha).toBe(confirmed.first.headSha)

    const ambiguous = await publicationFixture()
    ambiguous.first.validation = validationReceipt(ambiguous.issue, ambiguous.first.diff)
    ambiguous.first.pushAttempted = true
    await expect(
      pushCandidate(ambiguous.config, ambiguous.state, ambiguous.issue),
    ).rejects.toThrow('Publication of candidate')
    expect(ambiguous.git('ls-remote', '--heads', 'origin', `refs/heads/${ambiguous.branch}`)).toBe('')
  })

  it('quarantines a deleted published branch before base synchronization', async () => {
    const fixture = await publicationFixture()
    const { branch, config, first, git, issue, repositoryPath, state } = fixture
    first.validation = validationReceipt(issue, first.diff)
    await pushCandidate(config, state, issue)
    git('switch', 'master')
    writeFileSync(join(repositoryPath, 'src/base-new.ts'), 'export const next = true\n')
    git('add', '--all')
    git('commit', '-m', 'Advance master')
    git('push', 'origin', 'master')
    const advancedBaseSha = git('rev-parse', 'HEAD')
    git('switch', branch)
    git('push', 'origin', '--delete', branch)

    await expect(
      synchronizeCandidateBase(config, state, issue, advancedBaseSha),
    ).rejects.toThrow(`Published branch ${branch} is absent, expected ${first.headSha}`)
    expect(git('rev-parse', 'HEAD')).toBe(first.headSha)
  })

  it('rejects inconsistent published-head receipts in the journal', () => {
    const issue = record()
    authorizeRecord(issue)
    if (issue.provenance.kind !== 'active' || !issue.provenance.candidate) {
      throw new Error('Expected authorized candidate')
    }
    const candidate = issue.provenance.candidate
    candidate.publishedHeadSha = 'd'.repeat(40)
    candidate.pushAttempted = true
    expect(() => assertAdminIssueControllerState(controllerState(issue))).toThrow(
      'publishedHeadSha does not confirm',
    )
    candidate.publishedHeadSha = candidate.headSha
    candidate.pushAttempted = false
    expect(() => assertAdminIssueControllerState(controllerState(issue))).toThrow(
      'publishedHeadSha does not confirm',
    )
    candidate.pushAttempted = true
    expect(() => assertAdminIssueControllerState(controllerState(issue))).not.toThrow()
  })

  it('treats committed-candidate worktree drift as a provenance failure', () => {
    const issue = record()
    issue.branch = 'copilot/admin-todo-321-g1-fix'
    expect(() =>
      assertExactCandidateSnapshot(
        {
          branch: issue.branch,
          gitOperations: [],
          headSha: 'c'.repeat(40),
          status: '1 .M N... 100644 100644 100644 a b src/changed.ts\0',
          treeSha: 'd'.repeat(40),
        },
        issue,
        'c'.repeat(40),
        'd'.repeat(40),
      ),
    ).toThrow(AdminIssueProvenanceError)
  })

  it('waits for delayed merge metadata and identifies an exact merge in master history', async () => {
    const pullRequest = {
      base: {
        ref: 'master',
        repo: { full_name: 'SFenton/ha-sfenton-react-dash' },
      },
      head: {
        ref: 'copilot/admin-todo-321-g1-fix',
        repo: { full_name: 'SFenton/ha-sfenton-react-dash' },
        sha: 'b'.repeat(40),
      },
      html_url: 'https://github.com/SFenton/ha-sfenton-react-dash/pull/400',
      merge_commit_sha: null,
      merged_at: null,
      number: 400,
      state: 'open' as const,
    }
    let reads = 0
    let waits = 0
    const merged = await waitForMergedPullRequest(
      async () => {
        reads += 1
        if (reads < 3) return pullRequest
        return {
          ...pullRequest,
          merge_commit_sha: 'c'.repeat(40),
          merged_at: '2026-09-20T12:10:00.000Z',
          state: 'closed' as const,
        }
      },
      3,
      async (milliseconds) => {
        expect(milliseconds).toBe(2_000)
        waits += 1
      },
    )
    expect(merged?.merge_commit_sha).toBe('c'.repeat(40))
    expect({ reads, waits }).toEqual({ reads: 3, waits: 2 })

    const baseSha = 'a'.repeat(40)
    const candidateHeadSha = 'b'.repeat(40)
    const mergeSha = 'c'.repeat(40)
    const descendantSha = 'd'.repeat(40)
    expect(
      findExactMergeCommit(
        `${descendantSha} ${mergeSha}\n${mergeSha} ${baseSha} ${candidateHeadSha}\n`,
        baseSha,
        candidateHeadSha,
      ),
    ).toBe(mergeSha)
    expect(
      findExactMergeCommit(
        `${mergeSha} ${candidateHeadSha} ${baseSha}\n`,
        baseSha,
        candidateHeadSha,
      ),
    ).toBeUndefined()
  })

  it('serializes shared Git ref updates across parallel workers and retries lock contention', async () => {
    let active = 0
    let maxActive = 0
    const calls: string[] = []
    let contended = false
    const waits: number[] = []
    const run = (async (_file: string, args: string[]) => {
      active += 1
      maxActive = Math.max(maxActive, active)
      calls.push(args.join(' '))
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 5))
      active -= 1
      if (args[0] === 'fetch' && !contended) {
        contended = true
        return {
          exitCode: 1,
          stderr: "error: cannot lock ref 'refs/remotes/origin/master': Unable to create '/repo/.git/refs/remotes/origin/master.lock': File exists.",
          stdout: '',
        }
      }
      if (args[0] === 'push') return { exitCode: 1, stderr: 'rejected', stdout: '' }
      return { exitCode: 0, stderr: '', stdout: 'ok' }
    }) as Parameters<typeof createSharedGitRunner>[0]
    const runShared = createSharedGitRunner(run, async (milliseconds) => { waits.push(milliseconds) })
    const results = await Promise.all([
      runShared(['fetch', '--quiet', 'origin', 'master']),
      runShared(['fetch', '--quiet', 'origin', 'master']),
      runShared(['worktree', 'add', '/w', 'branch']),
    ])
    expect(maxActive).toBe(1)
    expect(results.map((result) => result.exitCode)).toEqual([0, 0, 0])
    expect(calls.filter((call) => call.startsWith('fetch'))).toHaveLength(3)
    expect(waits).toEqual([2_000])
    await expect(runShared(['push', 'origin', 'branch'])).rejects.toThrow('git push origin branch failed with exit 1')
    expect((await runShared(['push', 'origin', 'branch'], { allowFailure: true })).exitCode).toBe(1)
    expect((await runShared(['fetch', '--quiet', 'origin', 'master'])).exitCode).toBe(0)
  })

  it('regenerates only base-sync conflicts confined to generated files', () => {
    const inventory = 'scripts/i18n/generated/copy-inventory.json'
    expect(generatedOnlyConflict([inventory])).toBe(true)
    expect(generatedOnlyConflict([])).toBe(false)
    expect(generatedOnlyConflict([inventory, 'src/App.tsx'])).toBe(false)
    expect(generatedOnlyConflict(['scripts/i18n/generated/legacy-copy-baseline.json'])).toBe(false)
    const controller = readFileSync(resolve(process.cwd(), 'scripts/admin-issue-controller.ts'), 'utf8')
    expect(controller).toContain("'npm run i18n:sync', 10 * 60_000, undefined, unmerged,")
    expect(controller).toContain('const regeneration = await resolveGeneratedBaseSyncConflict(config, record.worktreePath)')
  })

  it('tells the worker the host limits on visual evidence text', () => {
    const prompt = buildWorkerPrompt(record())
    expect(prompt).toContain('alt at most 240 characters')
    expect(prompt).toContain('caption at most 1000 characters')
    expect(prompt).toContain('at most four images')
  })

  it('allows only auto-deployed dashboard paths from workers', () => {
    const inventory = 'scripts/i18n/generated/copy-inventory.json'
    expect(workerMutableInfrastructurePaths()).toEqual([inventory])
    expect(workerMutableInfrastructurePaths({ automationKind: 'deployment' })).toEqual([
      '.github/workflows/deploy-dashboard.yml',
      'scripts/deploy-dashboard-ci.test.ts',
      'scripts/deploy-dashboard-ci.ts',
      inventory,
    ])
    expect(workerMutableInfrastructurePaths({ automationKind: 'layout' })).toEqual([
      'docs/ux/layouts.md',
      'scripts/layout',
      inventory,
    ])
    expect(() => assertWorkerChangesSafe('/tmp', ['src/App.tsx', 'e2e/app.spec.ts'])).not.toThrow()
    expect(() => assertWorkerChangesSafe('/tmp', ['src/App.tsx', inventory])).not.toThrow()
    expect(() =>
      assertWorkerChangesSafe('/tmp', ['scripts/i18n/generated/legacy-copy-baseline.json']),
    ).toThrow('protected path')
    expect(() => assertWorkerChangesSafe('/tmp', ['scripts/i18n/inventory.ts'])).toThrow(
      'protected path',
    )
    expect(() => assertWorkerChangesSafe('/tmp', ['home-assistant/packages/example.yaml'])).toThrow(
      'outside the auto-deployed dashboard',
    )
    expect(() =>
      assertWorkerChangesSafe(
        '/tmp',
        ['.github/workflows/deploy-dashboard.yml', 'scripts/deploy-dashboard-ci.test.ts'],
        { automationKind: 'deployment' },
      ),
    ).not.toThrow()
    expect(() =>
      assertWorkerChangesSafe(
        '/tmp',
        ['scripts/admin-issue-controller.ts'],
        { automationKind: 'deployment' },
      ),
    ).toThrow('protected path')
    expect(() =>
      assertWorkerChangesSafe(
        '/tmp',
        [
          'docs/ux/layouts.md',
          'scripts/layout/plan.ts',
          'scripts/layout/run.test.ts',
          'scripts/layout/run.ts',
        ],
        { automationKind: 'layout' },
      ),
    ).not.toThrow()
    expect(() => assertWorkerChangesSafe('/tmp', ['scripts/layout/run.ts'])).toThrow(
      'protected path',
    )
    expect(() =>
      assertWorkerChangesSafe(
        '/tmp',
        ['docs/ux/layouts.md/extra'],
        { automationKind: 'layout' },
      ),
    ).toThrow('protected path')
    expect(() =>
      assertWorkerChangesSafe(
        '/tmp',
        ['scripts/layout/run.ts'],
        { automationKind: 'deployment' },
      ),
    ).toThrow('protected path')
    expect(() =>
      assertWorkerChangesSafe(
        '/tmp',
        ['playwright.config.ts'],
        { automationKind: 'layout' },
      ),
    ).toThrow('protected path')
  })

  it('rejects executable Copilot configuration outside the dedicated worker home', () => {
    const root = mkdtempSync(join(homedir(), '.admin-issue-controller-host-config-test-'))
    temporaryDirectories.push(root)
    const repositoryPath = join(root, 'repository')
    const policyPath = join(root, 'policy.d')
    mkdirSync(repositoryPath, { recursive: true })
    mkdirSync(join(repositoryPath, '.github/extensions'), { recursive: true })
    mkdirSync(policyPath, { recursive: true })
    expect(() => assertWorkerHostConfigurationSafe(repositoryPath, policyPath)).not.toThrow()

    writeFileSync(join(repositoryPath, '.github/extensions/unexpected.mjs'), 'export {}\n')
    expect(() => assertWorkerHostConfigurationSafe(repositoryPath, policyPath)).toThrow(
      'Project Copilot extensions are not allowed',
    )
    rmSync(join(repositoryPath, '.github/extensions'), { force: true, recursive: true })

    for (const mcpPath of ['.mcp.json', '.github/mcp.json', '.vscode/mcp.json']) {
      mkdirSync(dirname(join(repositoryPath, mcpPath)), { recursive: true })
      writeFileSync(join(repositoryPath, mcpPath), '{}\n')
      expect(() => assertWorkerHostConfigurationSafe(repositoryPath, policyPath)).toThrow(
        'Project MCP configuration is not allowed',
      )
      rmSync(join(repositoryPath, mcpPath))
    }

    writeFileSync(join(policyPath, 'README'), 'not a hook\n')
    expect(() => assertWorkerHostConfigurationSafe(repositoryPath, policyPath)).not.toThrow()
    writeFileSync(join(policyPath, 'mandatory.json'), '{"hooks":{}}\n')
    expect(() => assertWorkerHostConfigurationSafe(repositoryPath, policyPath)).toThrow(
      'Copilot policy hooks are not allowed',
    )
  })

  it('rejects executable Claude Code configuration before the fallback worker starts', () => {
    const root = mkdtempSync(join(homedir(), '.admin-issue-controller-host-config-test-'))
    temporaryDirectories.push(root)
    const repositoryPath = join(root, 'repository')
    const managedPath = join(root, 'managed')
    mkdirSync(repositoryPath, { recursive: true })
    mkdirSync(join(managedPath, 'managed-settings.d'), { recursive: true })
    expect(() => assertClaudeWorkerHostConfigurationSafe(repositoryPath, managedPath)).not.toThrow()

    mkdirSync(join(repositoryPath, '.claude/agents'), { recursive: true })
    writeFileSync(join(repositoryPath, '.claude/agents/unexpected.md'), '# agent\n')
    expect(() => assertClaudeWorkerHostConfigurationSafe(repositoryPath, managedPath)).toThrow(
      'Project Claude Code configuration is not allowed',
    )
    rmSync(join(repositoryPath, '.claude'), { force: true, recursive: true })

    writeFileSync(join(managedPath, 'managed-settings.json'), '{"model":"opus"}\n')
    expect(() => assertClaudeWorkerHostConfigurationSafe(repositoryPath, managedPath)).not.toThrow()
    writeFileSync(join(managedPath, 'managed-settings.d', 'mandatory.json'), '{"hooks":{}}\n')
    expect(() => assertClaudeWorkerHostConfigurationSafe(repositoryPath, managedPath)).toThrow(
      'Claude Code managed hooks are not allowed',
    )
  })

  it('requires immutable worker images and keeps mutable paths under the user home', () => {
    const root = mkdtempSync(join(homedir(), '.admin-issue-controller-test-'))
    temporaryDirectories.push(root)
    const repositoryPath = join(root, 'repository')
    const workerExtensionPath = join(root, 'worker-extension.mjs')
    const claudeTokenPath = join(root, 'claude-token')
    const hassMcpConfigPath = join(root, 'mcp-config.json')
    const runnerControllerConfigPath = join(root, 'runner-controller.json')
    mkdirSync(repositoryPath, { recursive: true })
    writeFileSync(workerExtensionPath, 'export {};\n')
    writeFileSync(claudeTokenPath, 'sk-ant-oat01-synthetic-test-token\n', { mode: 0o600 })
    writeFileSync(
      hassMcpConfigPath,
      JSON.stringify({
        mcpServers: {
          hass: { type: 'http', url: 'http://127.0.0.1:9583/private-test' },
          playwright: { command: '/usr/bin/false' },
        },
      }),
      { mode: 0o600 },
    )
    writeFileSync(
      runnerControllerConfigPath,
      JSON.stringify({ version: 1, workflowSha256: 'b'.repeat(64) }),
      { mode: 0o600 },
    )
    const configPath = join(root, 'controller.json')
    const base = {
      completionReceiptEntityId: 'input_text.admin_todo_completion_receipt',
      completionScript: 'script.complete_admin_todo_item',
      deploymentPollSeconds: 20,
      deploymentTimeoutMinutes: 90,
      hassMcpConfigPath,
      hassMcpServerName: 'hass',
      issueLabels: ['bug'],
      maxRepairAttempts: 3,
      ownerId: 3988463,
      ownerLogin: 'SFenton',
      pollSeconds: 30,
      repository: 'SFenton/ha-sfenton-react-dash',
      repositoryId: 1228257493,
      repositoryPath,
      requiredCheckAppId: 15368,
      requiredChecks: ['Playwright gate'],
      requiredWorkflow: 'deploy-dashboard.yml',
      runnerControllerConfigPath,
      runnerControllerService: 'ha-dashboard-runner-controller.service',
      stateDirectory: join(root, 'state'),
      claudeTokenPath,
      todoEntityId: 'todo.groceries',
      workerExtensionPath,
      workerImageId: `sha256:${'a'.repeat(64)}`,
      workerHome: join(root, 'worker-home'),
      workerTimeoutMinutes: 90,
      worktreeRoot: join(root, 'worktrees'),
    }
    writeFileSync(configPath, JSON.stringify(base))
    const loaded = loadAdminIssueControllerConfig(configPath)
    expect(loaded).toMatchObject({
      repository: base.repository,
      requiredCheckAppId: 15368,
      hassMcpConfigPath,
      hassMcpServerName: 'hass',
      runnerControllerConfigPath,
      runnerControllerService: 'ha-dashboard-runner-controller.service',
      workerImageId: base.workerImageId,
      maxConcurrentWorkers: 1,
    })
    expect(
      selectWorkerHassMcpConfig(JSON.parse(readFileSync(hassMcpConfigPath, 'utf8')), 'hass'),
    ).toEqual({
      mcpServers: {
        hass: { type: 'http', url: 'http://127.0.0.1:9583/private-test', tools: ['*'] },
      },
    })
    expect(readClaudeWorkerCredential(loaded)).toEqual({
      CLAUDE_CODE_OAUTH_TOKEN: 'sk-ant-oat01-synthetic-test-token',
    })
    chmodSync(claudeTokenPath, 0o644)
    expect(() => readClaudeWorkerCredential(loaded)).toThrow('must not be readable')
    chmodSync(claudeTokenPath, 0o600)
    expect(() => readClaudeWorkerCredential({ claudeTokenPath: join(root, 'missing-token') }))
      .toThrow('Missing Claude worker credential')
    const sandboxEnvironment = { ADMIN_ISSUE_WORKSPACE: '/private/worktree' }
    prepareCopilotHome(loaded)
    const copilotHome = join(base.workerHome, '.copilot')
    expect(JSON.parse(readFileSync(join(copilotHome, 'settings.json'), 'utf8')))
      .toMatchObject({ disableAllHooks: true, memory: false })
    expect(statSync(join(copilotHome, 'admin-issue-worker/server.mjs')).mode & 0o777).toBe(0o600)
    expect(buildWorkerMcpConfig(loaded, sandboxEnvironment)).toEqual({
      mcpServers: {
        hass: { type: 'http', url: 'http://127.0.0.1:9583/private-test', tools: ['*'] },
        'admin-issue-worker': {
          type: 'local',
          command: process.execPath,
          args: [join(copilotHome, 'admin-issue-worker/server.mjs')],
          env: sandboxEnvironment,
          tools: ['*'],
        },
      },
    })
    expect(workerMcpConfigPath(loaded)).toBe(join(copilotHome, 'mcp-config.json'))
    mkdirSync(join(copilotHome, 'skills/unreviewed'), { recursive: true })
    writeFileSync(join(copilotHome, 'copilot-instructions.md'), 'unreviewed\n')
    mkdirSync(join(copilotHome, 'session-state/fdc5c356-c9f0-42c1-8b54-492e5ea48f35'), { recursive: true })
    prepareCopilotHome(loaded)
    expect(existsSync(join(copilotHome, 'skills'))).toBe(false)
    expect(existsSync(join(copilotHome, 'copilot-instructions.md'))).toBe(false)
    expect(existsSync(join(copilotHome, 'session-state/fdc5c356-c9f0-42c1-8b54-492e5ea48f35')))
      .toBe(true)
    prepareClaudeHome(loaded)
    const claudeHome = join(base.workerHome, '.claude')
    expect(JSON.parse(readFileSync(join(claudeHome, 'settings.json'), 'utf8')))
      .toEqual({ disableAllHooks: true })
    expect(statSync(join(claudeHome, 'admin-issue-worker/server.mjs')).mode & 0o777).toBe(0o600)
    expect(buildClaudeWorkerMcpConfig(loaded, sandboxEnvironment)).toEqual({
      mcpServers: {
        hass: { type: 'http', url: 'http://127.0.0.1:9583/private-test' },
        'admin-issue-worker': {
          type: 'stdio',
          command: process.execPath,
          args: [join(claudeHome, 'admin-issue-worker/server.mjs')],
          env: sandboxEnvironment,
        },
      },
    })
    expect(workerClaudeMcpConfigPath(loaded)).toBe(join(claudeHome, 'worker-mcp.json'))
    mkdirSync(join(claudeHome, 'skills/unreviewed'), { recursive: true })
    mkdirSync(join(claudeHome, 'projects/-worktree'), { recursive: true })
    prepareClaudeHome(loaded)
    expect(existsSync(join(claudeHome, 'skills'))).toBe(false)
    expect(existsSync(join(claudeHome, 'projects/-worktree'))).toBe(true)
    const first = isolatedWorkerConfig(loaded, record())
    const second = isolatedWorkerConfig(loaded, { issueNumber: 322, uid: 'another-task' })
    expect(first.workerHome).not.toBe(second.workerHome)
    expect(workerMcpConfigPath(first)).not.toBe(workerMcpConfigPath(second))
    expect(() =>
      selectWorkerHassMcpConfig(JSON.parse(readFileSync(hassMcpConfigPath, 'utf8')), 'missing'),
    ).toThrow('is not configured')

    writeFileSync(configPath, JSON.stringify({ ...base, workerHome: homedir() }))
    expect(() => loadAdminIssueControllerConfig(configPath)).toThrow('must be a child')

    writeFileSync(configPath, JSON.stringify({ ...base, requiredChecks: [] }))
    expect(() => loadAdminIssueControllerConfig(configPath)).toThrow(
      'requiredChecks must include at least one protected check',
    )
    writeFileSync(configPath, JSON.stringify({ ...base, maxConcurrentWorkers: 10 }))
    expect(loadAdminIssueControllerConfig(configPath).maxConcurrentWorkers).toBe(10)
    writeFileSync(configPath, JSON.stringify({ ...base, maxConcurrentWorkers: 11 }))
    expect(() => loadAdminIssueControllerConfig(configPath)).toThrow('at most 10')

    writeFileSync(configPath, JSON.stringify({ ...base, workerImageId: 'node:latest' }))
    expect(() => loadAdminIssueControllerConfig(configPath)).toThrow('immutable sha256 image ID')

    writeFileSync(
      configPath,
      JSON.stringify({ ...base, runnerControllerService: '--system' }),
    )
    expect(() => loadAdminIssueControllerConfig(configPath)).toThrow(
      'systemd service unit name',
    )

    chmodSync(runnerControllerConfigPath, 0o644)
    writeFileSync(configPath, JSON.stringify(base))
    expect(() => loadAdminIssueControllerConfig(configPath)).toThrow(
      'runnerControllerConfigPath must not be readable',
    )
    chmodSync(runnerControllerConfigPath, 0o600)

    chmodSync(hassMcpConfigPath, 0o644)
    writeFileSync(configPath, JSON.stringify(base))
    expect(() => loadAdminIssueControllerConfig(configPath)).toThrow(
      'must not be readable by group or other users',
    )

    const overlappingMcpConfigPath = join(base.workerHome, 'source-mcp.json')
    writeFileSync(
      overlappingMcpConfigPath,
      JSON.stringify({ mcpServers: { hass: { url: 'http://127.0.0.1:9583/private-test' } } }),
      { mode: 0o600 },
    )
    writeFileSync(
      configPath,
      JSON.stringify({ ...base, hassMcpConfigPath: overlappingMcpConfigPath }),
    )
    expect(() => loadAdminIssueControllerConfig(configPath)).toThrow(
      'hassMcpConfigPath must not overlap workerHome',
    )
  })

  it('keeps the extension networkless and exposes only bounded repository mounts', () => {
    const extension = readFileSync(
      resolve(process.cwd(), 'ops/admin-issue-controller/worker-extension.mjs'),
      'utf8',
    )
    expect(extension).toContain('"--network",\n    "none"')
    expect(extension).toContain('com.sfenton.admin-issue-worker=${issueUid}')
    expect(extension).toContain('"ADMIN_ISSUE_CONTAINER_UID"')
    expect(extension).toContain('"ADMIN_ISSUE_READ_ONLY"')
    expect(extension).toContain('dst=/workspace${readOnly ? ",readonly" : ""}')
    expect(extension).toContain('Research-only issue cannot mount mutable workspace paths.')
    expect(extension).toContain('"--read-only"')
    expect(extension).toContain('"--cap-drop",\n    "ALL"')
    expect(extension).toContain('"ADMIN_ISSUE_GIT_COMMON_DIR"')
    expect(extension).toContain('".github"')
    expect(extension).toContain('"node_modules"')
    expect(extension).toContain('"scripts/lib/hassAdminTodo.ts"')
    expect(extension).toContain('"docs/ux/layouts.md"')
    expect(extension).toContain('"scripts/layout"')
    expect(extension).toContain('process.env.ADMIN_ISSUE_MUTABLE_PATHS')
    expect(extension).toContain('ALLOWED_MUTABLE_WORKSPACE_PATHS')
    expect(extension).toContain('if (mutableWorkspacePaths.includes(relativePath)) continue')
    expect(extension).toContain('src=/dev/null,dst=/workspace/${relativePath},readonly')
    expect(extension).toContain('/workspace/.cache:rw,nosuid,nodev')
    expect(extension).toContain('readonly')
    expect(extension).toContain('/^sha256:[a-f0-9]{64}$/')
    expect(extension).not.toContain('process.env,')
    const service = readFileSync(
      resolve(process.cwd(), 'ops/admin-issue-controller/admin-issue-controller.service'),
      'utf8',
    )
    expect(service).toContain('Environment="PATH=%h/.local/bin:/usr/local/bin:/usr/bin:/bin"')
    expect(service).toContain('ExecStart=%h/.local/bin/node')
  })

  it('creates trusted cache and research mounts but rejects traversal, symlinks, and public artifacts', () => {
    const { dockerArgsPath, root, run } = workerExtensionFixture()
    expect(existsSync(join(root, '.cache'))).toBe(false)
    const first = run()
    expect(first.status).toBe(0)
    expect(JSON.parse(first.stdout)).toEqual({
      resultType: 'success',
      textResultForLlm: 'worker-smoke-ok',
    })
    const research = join(root, 'artifacts/admin-issue-242/research')
    expect(lstatSync(join(root, '.cache')).isDirectory()).toBe(true)
    expect(lstatSync(join(root, 'node_modules/.vite-temp')).isDirectory()).toBe(true)
    expect(lstatSync(research).mode & 0o777).toBe(0o700)
    expect(execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }))
      .toBe('')
    const args = readFileSync(dockerArgsPath, 'utf8').trim().split('\n')
    expect(args).toContain('none')
    expect(args).toContain('--read-only')
    expect(args).toContain(`type=bind,src=${root},dst=/workspace,readonly`)
    expect(args).toContain(
      `type=bind,src=${research},dst=/workspace/artifacts/admin-issue-242/research`,
    )
    expect(args).toContain('type=bind,src=/dev/null,dst=/workspace/.env.development,readonly')
    const uid = process.getuid?.()
    const gid = process.getgid?.()
    if (uid === undefined || gid === undefined) throw new Error('Linux worker IDs are required')
    expect(args).toContain('/workspace/.cache:rw,nosuid,nodev,size=256m,uid=' +
      `${uid},gid=${gid}`)
    expect(args).toContain('/workspace/node_modules/.vite-temp:rw,nosuid,nodev,size=256m,uid=' +
      `${uid},gid=${gid}`)
    expect(args).not.toContain(`dst=/workspace/artifacts/admin-issue-242`)
    const outside = mkdtempSync(join(homedir(), '.admin-issue-extension-outside-'))
    temporaryDirectories.push(outside)
    writeFileSync(join(outside, 'unchanged'), 'outside\n')
    for (const path of [
      '.cache',
      'node_modules/.vite-temp',
      'artifacts',
      'artifacts/admin-issue-242',
      'artifacts/admin-issue-242/research',
    ]) {
      const target = join(root, path)
      rmSync(target, { force: true, recursive: true })
      symlinkSync(outside, target)
      const failure = run()
      expect(failure.status).not.toBe(0)
      expect(failure.stderr).toMatch(/not a real directory|must be ignored by Git|Git ignore verification failed/)
      rmSync(target, { force: true })
      expect(run().status).toBe(0)
    }
    for (const issueNumber of ['../242', '242/../../../tmp', '0', '0242']) {
      const failure = run({ ADMIN_ISSUE_NUMBER: issueNumber })
      expect(failure.status).not.toBe(0)
      expect(failure.stderr).toContain('Research artifact issue number is invalid')
    }
    chmodSync(research, 0o755)
    const publicArtifact = run()
    expect(publicArtifact.status).not.toBe(0)
    expect(publicArtifact.stderr).toContain('Research artifact directory is not private')
    chmodSync(research, 0o700)
    writeFileSync(join(root, '.gitignore'), '.cache/\nnode_modules/\n.env.development\n')
    const notIgnored = run()
    expect(notIgnored.status).not.toBe(0)
    expect(notIgnored.stderr).toContain('must be ignored by Git')
    writeFileSync(join(root, '.gitignore'), '.cache/\nartifacts/\nnode_modules/\n.env.development\n')
    mkdirSync(join(root, 'scripts'))
    const readOnlySource = join(root, 'scripts/admin-issue-controller.ts')
    symlinkSync(join(outside, 'unchanged'), readOnlySource)
    const unsafeRead = run()
    expect(unsafeRead.status).not.toBe(0)
    expect(unsafeRead.stderr).toContain('Worker mount source is a symbolic link')
    rmSync(readOnlySource)
    const mutableSource = join(root, 'scripts/layout')
    symlinkSync(outside, mutableSource)
    const unsafeWrite = run({
      ADMIN_ISSUE_MUTABLE_PATHS: 'scripts/layout',
      ADMIN_ISSUE_READ_ONLY: '0',
    })
    expect(unsafeWrite.status).not.toBe(0)
    expect(unsafeWrite.stderr).toContain('Worker mount source is a symbolic link')
    rmSync(mutableSource)
    expect(readFileSync(join(outside, 'unchanged'), 'utf8')).toBe('outside\n')
    mkdirSync(join(root, 'scripts/i18n/generated'), { recursive: true })
    writeFileSync(join(root, 'scripts/i18n/generated/copy-inventory.json'), '{}\n')
    const ordinary = run({
      ADMIN_ISSUE_MUTABLE_PATHS: 'scripts/i18n/generated/copy-inventory.json',
      ADMIN_ISSUE_READ_ONLY: '0',
    })
    expect(ordinary.status).toBe(0)
    const ordinaryArgs = readFileSync(dockerArgsPath, 'utf8')
    expect(ordinaryArgs).toContain(`type=bind,src=${root},dst=/workspace\n`)
    expect(ordinaryArgs).toContain(
      `type=bind,src=${join(root, 'scripts/i18n')},dst=/workspace/scripts/i18n,readonly`,
    )
    expect(ordinaryArgs).toContain(
      `type=bind,src=${join(root, 'scripts/i18n/generated/copy-inventory.json')},` +
        'dst=/workspace/scripts/i18n/generated/copy-inventory.json\n',
    )
    expect(ordinaryArgs).not.toContain('dst=/workspace/artifacts/admin-issue-242/research')
  })

  it.skipIf(!process.env.ADMIN_ISSUE_DOCKER_SMOKE_IMAGE)(
    'runs a read-only research PNG and tracked-write denial in the pinned networkless Docker image',
    () => {
      const { root, run } = workerExtensionFixture()
      const png = mockupPng(70)
      const command = [
        'node -e',
        JSON.stringify([
          'const fs = require("node:fs");',
          'const zlib = require("node:zlib");',
          'const file = "artifacts/admin-issue-242/research/smoke.png";',
          `fs.writeFileSync(file, Buffer.from("${png.toString('base64')}", "base64"));`,
          'fs.writeFileSync(".cache/transient", "tmpfs only");',
          'const image = fs.readFileSync(file);',
          'if (image.readUInt32BE(16) !== 1 || image.readUInt32BE(20) !== 1) throw Error("Invalid PNG dimensions");',
          'const raw = zlib.inflateSync(image.subarray(41, 41 + image.readUInt32BE(33)));',
          'if (!raw.equals(Buffer.from([0, 70, 64, 128]))) throw Error("Invalid PNG pixel");',
          'for (const path of ["src/locked.txt", "artifacts/outside.png"]) {',
          '  try { fs.writeFileSync(path, "not allowed"); throw Error("Workspace was writable: " + path); }',
          '  catch (error) { if (error.code !== "EACCES" && error.code !== "EROFS") throw error; }',
          '}',
          'process.stdout.write("research-png-verified");',
        ].join(' ')),
      ].join(' ')
      const result = run({
        ADMIN_ISSUE_TEST_COMMAND: command,
        ADMIN_ISSUE_WORKER_IMAGE: process.env.ADMIN_ISSUE_DOCKER_SMOKE_IMAGE ?? '',
      }, false)
      expect(result.status).toBe(0)
      expect(JSON.parse(result.stdout)).toEqual({
        resultType: 'success',
        textResultForLlm: 'research-png-verified',
      })
      expect(readFileSync(join(root, 'artifacts/admin-issue-242/research/smoke.png')))
        .toEqual(png)
      expect(existsSync(join(root, '.cache/transient'))).toBe(false)
      expect(readFileSync(join(root, 'src/locked.txt'), 'utf8')).toBe('immutable\n')
      expect(execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }))
        .toBe('')
    },
  )

  it('pins the worker model and grants the worker unrestricted CLI permissions', () => {
    const controller = readFileSync(resolve(process.cwd(), 'scripts/admin-issue-controller.ts'), 'utf8')
    expect(controller).toContain("WORKER_COPILOT_MODEL = 'claude-opus-5.6'")
    expect(controller).toContain("WORKER_COPILOT_REASONING_EFFORT = 'medium'")
    expect(controller).toContain("'--reasoning-effort',\n    WORKER_COPILOT_REASONING_EFFORT")
    expect(controller).toContain("'--disable-builtin-mcps'")
    expect(controller).toContain("'--no-ask-user'")
    expect(controller).toContain("'--secret-env-vars',\n    'GH_TOKEN'")
    expect(controller).toContain('config.hassMcpServerName')
    expect(controller).toContain(
      'buildCopilotWorkerArgs(run.sessionId, record.sessionName, commonArgs, resume)',
    )
    expect(controller).toContain("WORKER_CLAUDE_MODEL = 'claude-opus-5-6'")
    expect(controller).toContain("WORKER_CLAUDE_EFFORT = 'medium'")
    expect(controller).toContain("'--strict-mcp-config'")
    expect(controller).toContain("'--setting-sources',\n    'user'")
    expect(controller).toContain('disableAllHooks: true')
    expect(controller).toContain("'plugins'")
    expect(controller).toContain("const ALLOWED_WORKER_PATHS = ['e2e/', 'public/', 'src/']")
    expect(controller).toContain("'--allow-all-tools'")
    expect(controller).toContain("'--allow-all-paths'")
    expect(controller).toContain("'--allow-all-urls'")
    expect(controller).not.toContain("'--available-tools'")
    expect(controller).not.toContain("'--allowedTools'")
    expect(controller).toContain('MAX_BASE_RESYNCS_PER_GENERATION = 2')
    expect(controller).toContain("runCommand('git', ['merge', '--abort']")
    expect(controller).toContain('assertPullRequestBinding(')
    expect(controller).toContain('assertRequiredChecksCurrent(')
    expect(controller).toContain('verifyMergedPullRequest(')
    expect(controller).toContain('verifyIssueVisualEvidenceComment(')
    expect(controller).toContain('issues/comments/${existing.id}')
    expect(controller).toContain('assertDeploymentRunSucceeded(run)')
    expect(controller).toContain('assertWorkerChangesSafe(record.worktreePath, files, record)')
    expect(controller).toContain('recoverBlockedDeployments(config, client, state, reconcileInputs)')
    expect(controller).toContain('recoverExistingReleaseVerifications(config, client, state, reconcileInputs)')
    expect(controller).toContain('loadBoundDeploymentReceipt(config, record)')
    expect(controller).toContain('verifySuccessfulRequiredChecksForHead(')
    expect(controller).toContain('assertExistingReleaseVerificationSnapshot(')
    expect(controller).toContain('## Existing release verified')
    expect(controller).toContain("record.automationKind === 'layout'")
    expect(controller).toContain('waitForLayoutWorkflow(')
    expect(controller).toContain('return mergedReleaseWaitStillCurrent(record, generation, mergeSha)')
    expect(controller).not.toContain("() => refreshInputs('deploying')")
    const layoutWait = controller.slice(
      controller.indexOf('async function waitForLayoutWorkflow('),
      controller.indexOf('function bindVerifiedLayoutWorkflow('),
    )
    expect(layoutWait).toContain(
      'const verdict = automatedLayoutJobVerdict(jobs)',
    )
    expect(layoutWait).toContain(
      'await ensureMasterRedIssue(config, state, record, run, verdict.unrelatedFailures)',
    )
    expect(layoutWait).toContain(
      'const coverage = await verifyLayoutIncidentWorkflowCoverage(',
    )
    expect(controller).toContain('record.receipts.layoutIncidentCoverageSha256 = coverageSha256')
    expect(controller).toContain('await verifyLayoutIncidentWorkflowCoverage(')
    expect(controller).toContain('bindVerifiedLayoutWorkflow(record, result)')
    expect(controller).toContain('finalizeLayoutIssue(config, state, record, result.run, reconcileInputs)')
    expect(controller).toContain('await closeControllerIssue(config, state, record, reconcileInputs)')
    expect(controller).toContain('await assertFreshFinalizationInputs(record, reconcileInputs)')
    expect(controller).toContain('reauthorizePersistedIosFollowUpFromGitHub(config, record)')
    expect(controller).toContain('canonicalIssueTextFromGitHub(config, record)')
    expect(controller).toContain('restoreReadyOutcomeFromWorkerLog(config, record)')
    expect(controller).toContain('waitForPullRequestHead(')
    expect(controller).toContain(
      'shouldVerifyExistingPullRequestVisualEvidence(previousCandidate)',
    )
    expect(controller).toContain('assertFinalizationAuthorized(record)')
    expect(controller).not.toContain("'--force-with-lease'")
    expect(controller).not.toContain("'--amend'")
    expect(controller).not.toContain("['rebase'")
    expect(controller).not.toContain("['reset'")
    expect(controller).not.toContain('record.pr.headSha')
    expect(controller).not.toContain('record.pr.mergeSha')
    const completionReceipt = controller.indexOf('record.receipts.todoCompletedAt = now()')
    const cleanup = controller.indexOf('await cleanupWorktree(config, record, true)', completionReceipt)
    const completed = controller.indexOf("record.phase = 'completed'", cleanup)
    expect(completionReceipt).toBeGreaterThan(-1)
    expect(cleanup).toBeGreaterThan(completionReceipt)
    expect(completed).toBeGreaterThan(cleanup)
    const existingRelease = controller.indexOf(
      'async function finalizeExistingReleaseVerification',
    )
    const existingComment = controller.indexOf(
      'formatExistingReleaseCompletionComment(',
      existingRelease,
    )
    const existingClose = controller.indexOf(
      'await closeControllerIssue(config, state, record, reconcileInputs)',
      existingComment,
    )
    const existingTodo = controller.indexOf(
      'await completeAdminTodoGuarded(',
      existingClose,
    )
    const existingCleanup = controller.indexOf(
      'await cleanupWorktree(config, record, true)',
      existingTodo,
    )
    expect(existingRelease).toBeGreaterThan(-1)
    expect(existingComment).toBeGreaterThan(existingRelease)
    expect(existingClose).toBeGreaterThan(existingComment)
    expect(controller.slice(
      controller.indexOf('async function closeControllerIssue('),
      existingRelease,
    )).toContain("state: 'closed'")
    expect(existingTodo).toBeGreaterThan(existingClose)
    expect(existingCleanup).toBeGreaterThan(existingTodo)
  })

  it('directs workers to gather Home Assistant evidence before asking the operator', () => {
    const prompt = buildWorkerPrompt(record())
    expect(prompt).toContain('Use the configured Home Assistant MCP server directly')
    expect(prompt).toContain('operator-equivalent Home Assistant access')
    expect(prompt).toContain('Gather available Home Assistant evidence yourself')
    expect(prompt).toContain('artifacts/admin-issue-321/')
    expect(prompt).toContain('"visualEvidence"')
    expect(prompt).toContain('"resolved_without_pr"')
    expect(prompt).toContain('"visualChange"')
    expect(prompt).toContain('both the pull request and the GitHub issue update')
    expect(prompt).toContain('Images supplement tests')
    expect(prompt).toContain('Manual iOS follow-up is exceptional')
    expect(prompt).toContain('An iPhone involved only as a Home Assistant presence device')
    expect(prompt).not.toContain('Do not use host filesystem, shell, GitHub, Home Assistant')

    const layoutRecord = record()
    layoutRecord.automationKind = 'layout'
    const layoutPrompt = buildWorkerPrompt(layoutRecord)
    expect(layoutPrompt).toContain('trusted layout-failure issue')
    expect(layoutPrompt).toContain('docs/ux/layouts.md')
    expect(layoutPrompt).toContain('scripts/layout')
    expect(layoutPrompt).toContain('focused provenance-bound mixed-context runs')
    expect(layoutPrompt).toContain('protected post-merge Automated layout job')
    expect(layoutPrompt).toContain('For a failed layout plan, inspect the named source')
    expect(layoutPrompt).toContain('no browser attempts or checkpoints ran')
    expect(layoutPrompt).not.toContain('.github/workflows/deploy-dashboard.yml')
  })

  it('keeps a long operator research-only issue open and prevents implementation', () => {
    const summary =
      `${'Investigate the vacuum actions and dock clean interaction. '.repeat(6)}` +
      'I want you to research and propose what we should do next, but I don’t want you to actually go implement anything yet.'
    const issue = record()
    issue.issueNumber = 242
    issue.issueUrl = 'https://github.com/SFenton/ha-sfenton-react-dash/issues/242'
    issue.title = issueTitle(summary)
    issue.description = ''
    issue.inputs[0].body = ''
    appendIssueInput(issue, {
      body: 'Show me mockups of each example',
      createdAt: '2026-09-25T05:40:08.000Z',
      externalId: 'comment:242',
      source: 'issue-comment',
      sourceKey: 'comment:242',
      sourceUpdatedAt: '2026-09-25T05:40:08.000Z',
    })
    issue.receipts.researchOnlyScope = 'true'
    issue.worktreePath = '/private/issue-worktree'
    const config = { ownerId: 3988463, ownerLogin: 'SFenton' }
    const body = issueBody({ description: '', summary, uid: issue.uid })
    const githubIssue = {
      author_association: 'OWNER',
      body,
      created_at: issue.createdAt,
      html_url: issue.issueUrl,
      number: issue.issueNumber,
      state: 'open' as const,
      title: issue.title,
      updated_at: issue.updatedAt,
      user: { id: config.ownerId, login: config.ownerLogin },
    }
    expect(issue.title).not.toContain('don’t want you')
    expect(buildInitialInput({
      status: 'needs_action', summary, uid: issue.uid,
    }).body).toBe(summary)
    expect(canonicalWorkerIssueBody(config, issue, githubIssue)).toBe(body)
    expect(researchOnlyRequested(issue, body)).toBe(true)
    const prompt = buildWorkerPrompt(issue, body)
    expect(prompt).toContain('research-only')
    expect(prompt).toContain('don’t want you to actually go implement anything yet')
    expect(prompt).toContain('Show me mockups of each example')
    expect(prompt).toContain('artifacts/admin-issue-242/research/')
    expect(prompt).toContain('render exactly one distinct PNG for each requested alternative')
    expect(prompt).toContain('needs_input.visualEvidence')
    expect(prompt).not.toContain('Otherwise implement the complete fix')
    const researchArgs = workerPermissionArgs('hass', true)
    expect(researchArgs).toEqual([
      '--allow-all-tools',
      '--allow-all-paths',
      '--allow-all-urls',
    ])
    expect(workerPermissionArgs('hass', false)).toEqual([
      '--allow-all-tools',
      '--allow-all-paths',
      '--allow-all-urls',
    ])
    expect(claudeWorkerPermissionArgs('hass', true))
      .toEqual(['--permission-mode', 'bypassPermissions'])
    expect(claudeWorkerPermissionArgs('hass', false))
      .toEqual(['--permission-mode', 'bypassPermissions'])
    expect(() => assertResearchOnlyOutcome(issue, { decision: 'ready_for_pr' }, []))
      .toThrow('cannot implement or close')
    expect(() => assertResearchOnlyOutcome(issue, { decision: 'resolved_without_pr' }, []))
      .toThrow('cannot implement or close')
    expect(() => assertResearchOnlyOutcome(issue, { decision: 'needs_input' }, ['src/changed.tsx']))
      .toThrow('must leave its assigned worktree clean')
    expect(() => assertResearchOnlyOutcome(issue, { decision: 'needs_input' }, []))
      .not.toThrow()
    expect(() => canonicalWorkerIssueBody(config, issue, {
      ...githubIssue,
      body: 'Owner marker missing',
    })).toThrow('lost its owner or UID')
    expect(() => canonicalWorkerIssueBody(config, issue, {
      ...githubIssue,
      state: 'closed',
    })).toThrow('not a bound, open')

    appendIssueInput(issue, {
      body: 'Please implement this now',
      createdAt: '2026-09-24T17:00:00.000Z',
      externalId: 'comment:owner-approval',
      source: 'issue-comment',
    })
    expect(researchOnlyRequested(issue, body)).toBe(false)
    expect(buildWorkerPrompt(issue, body)).toContain('Otherwise implement the complete fix')
  })

  it('binds short owner approval to the exact controller question even after a blocked worker', () => {
    const { context, issue, originalIssueBody, reply } = approvedDonetickIssue()
    expect(researchOnlyRequested(issue, originalIssueBody)).toBe(true)
    expect(buildWorkerPrompt(issue, originalIssueBody)).toContain('research-only')
    for (const approval of [
      'Approve',
      'Approved.',
      'Yes, please',
      'Go ahead',
      'Approved for HASS mutation to continue work',
      'Approve permanent deletion of all three task IDs',
    ]) {
      issue.inputs[2].body = approval
      reply.body = approval
      const decision = researchOnlyDecision(issue, originalIssueBody, context)
      expect(decision).toMatchObject({
        approvedScope: {
          option: 'Approve permanent deletion of all three task IDs',
          question: 'Do you approve permanently deleting Fridge Clean (169), Clean Guest Bathroom (180), and Clean Master Bathroom (181)?',
        },
        researchOnly: false,
      })
      const prompt = buildWorkerPrompt(issue, originalIssueBody,
        decision.researchOnly, decision.approvedScope)
      expect(prompt).toContain('Otherwise implement the complete fix')
      expect(prompt).toContain('It authorizes only that option')
      expect(prompt).toContain('not unrelated Home Assistant changes, a restart, deployment')
    }
    issue.inputs[2].body = 'Approved for implementation.'
    expect(researchOnlyRequested(issue, originalIssueBody)).toBe(false)
  })

  it('rejects ambiguous, edited, stale, or forged short approvals without weakening research-only', () => {
    const { context, issue, originalIssueBody, question, reply } = approvedDonetickIssue()
    const withQuestion = (body: string) => ({
      ...context,
      comments: context.comments.map((comment) => comment.id === question.id
        ? { ...comment, body }
        : comment),
    })
    expect(researchOnlyRequested(issue, originalIssueBody, {
      ...context,
      comments: context.comments.map((comment) => comment.id === reply.id
        ? { ...comment, user: { id: 1, login: 'SFenton' } }
        : comment),
    })).toBe(true)
    expect(researchOnlyRequested(issue, originalIssueBody, {
      ...context,
      comments: context.comments.map((comment) => comment.id === question.id
        ? { ...comment, author_association: 'MEMBER' }
        : comment),
    })).toBe(true)
    expect(researchOnlyRequested({
      ...issue,
      inputs: issue.inputs.map((input) => input.revision === 3
        ? { ...input, sourceKey: 'comment:999' }
        : input),
    }, originalIssueBody, context)).toBe(true)
    expect(researchOnlyRequested({
      ...issue,
      inputs: issue.inputs.map((input) => input.revision === 3
        ? { ...input, source: 'todo-updated' }
        : input),
    }, originalIssueBody, context)).toBe(true)
    expect(researchOnlyRequested(issue, originalIssueBody, {
      ...context,
      comments: context.comments.map((comment) => comment.id === reply.id
        ? { ...comment, updated_at: '2026-09-25T06:00:00Z' }
        : comment),
    })).toBe(true)
    expect(researchOnlyRequested(issue, originalIssueBody, {
      ...context,
      comments: context.comments.map((comment) => comment.id === question.id
        ? { ...comment, updated_at: '2026-09-25T06:00:00Z' }
        : comment),
    })).toBe(true)
    expect(researchOnlyRequested(issue, originalIssueBody,
      withQuestion(question.body.replace('questions-r2', 'questions-r1')))).toBe(true)

    const unsafeQuestion = (questionText: string, options: string[]) =>
      formatQuestionsComment(issue.uid, 2, {
        decision: 'needs_input',
        iosFollowUp: { reason: '', required: false },
        questions: [{ options, question: questionText }],
        schemaVersion: 1,
        summary: 'A decision is needed.',
        visualEvidence: [],
      })
    expect(researchOnlyRequested(issue, originalIssueBody, withQuestion(unsafeQuestion(
      'Which vacuum control policy should a later implementation use?',
      ['Separate scopes', 'Conservative session controls'],
    )))).toBe(true)
    expect(researchOnlyRequested(issue, originalIssueBody, withQuestion(unsafeQuestion(
      'Do you approve implementing one of these alternatives?',
      ['Approve implementing option A', 'Approve implementing option B', 'Defer'],
    )))).toBe(true)
    expect(researchOnlyRequested(issue, originalIssueBody, withQuestion(unsafeQuestion(
      'Do you authorize deleting the tasks and restarting Home Assistant?',
      ['Approve deletion and restart', 'Do not proceed'],
    )))).toBe(true)
    issue.inputs[2].body = 'Approve only selected task IDs; specify which'
    reply.body = issue.inputs[2].body
    expect(researchOnlyRequested(issue, originalIssueBody, context)).toBe(true)
    issue.inputs[2].body = 'Approve the HA restart too'
    reply.body = issue.inputs[2].body
    expect(researchOnlyRequested(issue, originalIssueBody, context)).toBe(true)
    issue.inputs[2].body = 'Approve'
    reply.body = issue.inputs[2].body
    expect(researchOnlyRequested(issue, originalIssueBody, withQuestion(unsafeQuestion(
      'Do you approve deleting the tasks?',
      ['Discuss which tasks to delete', 'Defer'],
    ).replace('## Decision needed', '  - Approve all three task deletions\n\n## Decision needed')))).toBe(true)
    expect(researchOnlyRequested(issue, originalIssueBody, {
      ...context,
      comments: [...context.comments, {
        author_association: 'OWNER',
        body: 'Wait, I changed my mind',
        created_at: '2026-09-25T05:43:00Z',
        id: 503,
        updated_at: '2026-09-25T05:43:00Z',
        user: { id: 3988463, login: 'SFenton' },
      }],
    })).toBe(true)
    appendIssueInput(issue, {
      body: 'Do not implement this yet.',
      createdAt: '2026-09-25T05:44:00Z',
      externalId: 'comment:504',
      source: 'issue-comment',
    })
    expect(researchOnlyRequested(issue, originalIssueBody, context)).toBe(true)
  })
})

describe('owner-filed issue intake and recovery', () => {
  const ownerConfig = { ownerId: 3988463, ownerLogin: 'SFenton' }
  const ownerIssue = (overrides: Record<string, unknown> = {}) => ({
    author_association: 'OWNER',
    body: 'The dashboard should keep this control visible.',
    created_at: '2026-10-04T12:00:00.000Z',
    html_url: 'https://github.com/SFenton/ha-sfenton-react-dash/issues/320',
    labels: [],
    number: 320,
    state: 'open' as const,
    title: 'Keep the control visible',
    updated_at: '2026-10-04T12:00:00.000Z',
    user: { id: 3988463, login: 'SFenton' },
    ...overrides,
  })

  it('accepts only unmarked owner-filed issues and builds their ordinary worker record', () => {
    const issue = ownerIssue()
    expect(trustedOwnerFiledIssue(ownerConfig, issue)).toBe(true)
    expect(trustedOwnerFiledIssue(ownerConfig, ownerIssue({
      body: '<!-- master-ci-failure-run-37167778164 -->',
    }))).toBe(true)
    expect(trustedOwnerFiledIssue(ownerConfig, ownerIssue({
      user: { id: 1, login: 'SFenton' },
    }))).toBe(false)
    expect(trustedOwnerFiledIssue(ownerConfig, ownerIssue({
      author_association: 'MEMBER',
    }))).toBe(false)
    expect(trustedOwnerFiledIssue(ownerConfig, ownerIssue({
      pull_request: {},
    }))).toBe(false)
    expect(trustedOwnerFiledIssue(ownerConfig, ownerIssue({
      body: '<!-- layout-failure-commit-deadbeef -->',
    }))).toBe(false)
    expect(trustedOwnerFiledIssue(ownerConfig, ownerIssue({
      body: '<!-- admin-todo-uid:existing-admin-uid -->',
    }))).toBe(false)
    expect(trustedOwnerFiledIssue(ownerConfig, ownerIssue({
      labels: [{ name: 'Controller:Manual' }],
    }))).toBe(false)
    expect(trustedOwnerFiledIssue(ownerConfig, ownerIssue({
      labels: ['WONTFIX'],
    }))).toBe(false)

    const ownerRecord = buildGitHubIssueRecord(issue, 'github-owner', '2026-10-04T12:01:00.000Z')
    expect(ownerRecord).toMatchObject({
      description: issue.body,
      issueNumber: 320,
      origin: 'github-owner',
      phase: 'queued',
      uid: 'github-issue-320',
    })
    expect(ownerRecord.automationKind).toBeUndefined()
    expect(ownerRecord.inputs).toEqual([expect.objectContaining({
      body: 'Keep the control visible\n\nThe dashboard should keep this control visible.',
      source: 'github-issue',
    })])
    const automationRecord = buildGitHubIssueRecord(
      ownerIssue({ body: '<!-- layout-failure-commit-deadbeef -->' }),
      'github-automation',
      '2026-10-04T12:01:00.000Z',
      'layout',
    )
    expect(automationRecord).toMatchObject({
      automationKind: 'layout',
      origin: 'github-automation',
    })
  })

  it('parses owner GitHub origin state and canonical empty reports safely', () => {
    const ownerRecord = buildGitHubIssueRecord(
      ownerIssue({ body: null }),
      'github-owner',
      '2026-10-04T12:01:00.000Z',
    )
    const state: AdminIssueControllerState = {
      baselineCompletedAt: '2026-10-04T12:00:00.000Z',
      ignoredUids: [],
      issues: { [ownerRecord.uid]: ownerRecord },
      updatedAt: '2026-10-04T12:01:00.000Z',
      version: 3,
    }
    expect(() => assertAdminIssueControllerState(state)).not.toThrow()
    expect(adminTodoCompletionRequired(record())).toBe(true)
    expect(adminTodoCompletionRequired(ownerRecord)).toBe(false)
    const automationRecord = { ...ownerRecord, origin: 'github-automation' as const }
    expect(adminTodoCompletionRequired(automationRecord)).toBe(false)

    const invalid = structuredClone(state)
    invalid.issues[ownerRecord.uid].automationKind = 'layout'
    expect(() => assertAdminIssueControllerState(invalid)).toThrow('automationKind')

    expect(canonicalWorkerIssueBody(ownerConfig, ownerRecord, ownerIssue({ body: null }))).toBe('')
    expect(() => canonicalWorkerIssueBody(ownerConfig, ownerRecord, ownerIssue({
      body: '<!-- dashboard-deployment-failure-run-1 -->',
    }))).toThrow('trusted owner origin')
    expect(() => canonicalWorkerIssueBody(ownerConfig, ownerRecord, ownerIssue({
      body: '<!-- admin-todo-uid:other -->',
    }))).toThrow('trusted owner origin')
    expect(() => canonicalWorkerIssueBody(ownerConfig, ownerRecord, ownerIssue({
      user: { id: 1, login: 'SFenton' },
    }))).toThrow('trusted owner origin')
  })

  it('parses operational owner commands without turning them into requirements', () => {
    expect(parseOwnerSlashCommand('\n /RETRY  explain the test failure\nand preserve the diagnostics')).toEqual({
      command: 'retry',
      note: 'explain the test failure\nand preserve the diagnostics',
    })
    expect(parseOwnerSlashCommand('/retriage\nStart again')).toEqual({
      command: 'retriage',
      note: 'Start again',
    })
    expect(parseOwnerSlashCommand('/retrying')).toBeUndefined()
    expect(parseOwnerSlashCommand('Please /retry')).toBeUndefined()
  })

  it('plans blocked retries without weakening provenance and honors exponential backoff', () => {
    expect(blockedRetryPlan({
      provenance: { kind: 'legacy-untrusted' },
    })).toBe('new-generation')
    expect(blockedRetryPlan({
      provenance: {
        kind: 'active',
        quarantine: {
          detectedAt: '2026-10-04T12:00:00.000Z',
          diagnosticsSha256: 'a'.repeat(64),
          reason: 'unsafe',
        },
      },
    })).toBe('new-generation')
    expect(blockedRetryPlan({
      provenance: { kind: 'active', merge: {} },
    })).toBe('reverify-release')
    expect(blockedRetryPlan({
      pr: { number: 1, url: 'https://example.test/pull/1' },
      provenance: { kind: 'active', candidate: {} },
    })).toBe('recheck-pull-request')
    expect(blockedRetryPlan({ provenance: { kind: 'none' } })).toBe('requeue-worker')

    const blocked = record()
    blocked.phase = 'blocked'
    blocked.processedRevision = blocked.inputRevision
    blocked.receipts = {
      autoRetryCount: '0',
      autoRetryEligible: 'true',
      controllerBlockedAt: '2026-10-04T12:00:00.000Z',
    }
    const base = Date.parse(blocked.receipts.controllerBlockedAt)
    expect(autoRetryDue(blocked, base + 30 * 60_000 - 1)).toBe(false)
    expect(autoRetryDue(blocked, base + 30 * 60_000)).toBe(true)
    blocked.receipts.autoRetryCount = '1'
    expect(autoRetryDue(blocked, base + 60 * 60_000 - 1)).toBe(false)
    expect(autoRetryDue(blocked, base + 60 * 60_000)).toBe(true)
    blocked.receipts.autoRetryCount = '2'
    expect(autoRetryDue(blocked, base + 120 * 60_000 - 1)).toBe(false)
    expect(autoRetryDue(blocked, base + 120 * 60_000)).toBe(true)
    blocked.receipts.autoRetryCount = '3'
    expect(autoRetryDue(blocked, base + 240 * 60_000)).toBe(false)
    blocked.receipts.autoRetryCount = '0'
    blocked.receipts.autoRetryEligible = 'false'
    expect(autoRetryDue(blocked, base + 30 * 60_000)).toBe(false)
    blocked.receipts.autoRetryEligible = 'true'
    blocked.inputRevision += 1
    expect(autoRetryDue(blocked, base + 30 * 60_000)).toBe(false)
    blocked.inputRevision -= 1
    blocked.workerClaim = {
      generation: blocked.generation,
      id: 'claim',
      inputRevision: blocked.inputRevision,
      startedAt: '2026-10-04T12:00:00.000Z',
    }
    expect(autoRetryDue(blocked, base + 30 * 60_000)).toBe(false)
    delete blocked.workerClaim

    const legacy = record()
    legacy.phase = 'blocked'
    legacy.processedRevision = legacy.inputRevision
    legacy.lastOutcome = {
      decision: 'blocked',
      iosFollowUp: { reason: '', required: false },
      questions: [],
      reason: 'Layout incident coverage is unverified',
      schemaVersion: 1,
      summary: 'The autonomous fix could not pass its required validation.',
      visualEvidence: [],
    }
    legacy.receipts = {
      controllerBlockedAt: '2026-10-04T12:00:00.000Z',
      controllerBlockedReason: 'Layout incident coverage is unverified',
    }
    expect(autoRetryDue(legacy, base + 30 * 60_000)).toBe(true)
    legacy.receipts.controllerBlockedReason = 'Pull request #9 was closed without being merged.'
    expect(autoRetryDue(legacy, base + 30 * 60_000)).toBe(false)
    legacy.receipts.controllerBlockedReason = 'Layout incident coverage is unverified'
    legacy.lastOutcome = { ...legacy.lastOutcome, summary: 'Worker could not proceed.' }
    expect(autoRetryDue(legacy, base + 30 * 60_000)).toBe(false)
  })

  it('receipts block retries compatibly and makes layout contract ownership repairable', () => {
    const blocked = record()
    expect(blockedCommentReceipt(blocked)).toBe('controller-blocked-r1-a0')
    blocked.receipts.retryEpoch = '2'
    expect(blockedCommentReceipt(blocked)).toBe('controller-blocked-r1-a0-t2')
    const outcome = {
      decision: 'blocked' as const,
      iosFollowUp: { reason: '', required: false },
      questions: [],
      reason: 'A contract hunk is missing.',
      schemaVersion: 1 as const,
      summary: 'Validation failed.',
      visualEvidence: [],
    }
    expect(formatBlockedComment(
      blocked.uid,
      blocked.inputRevision,
      outcome,
      'The controller will retry automatically in about 30 minutes (retry 1 of 3).',
    )).toContain('retry automatically')
    expect(formatBlockedComment(
      blocked.uid,
      blocked.inputRevision,
      outcome,
      'Automatic retries are exhausted (or not applicable to this block).',
    )).toContain('Automatic retries are exhausted')
    expect(() => focusedLayoutAcceptanceScenarios(
      '@@ -3,1 +3,1 @@\n-  unknown: true\n+  unknown: false\n',
    )).toThrow(AdminIssueRepairableValidationError)
  })

  it('preserves layout follow-up and retry epochs across a fresh generation', () => {
    const issue = record()
    issue.receipts.layoutFollowUpGenerations = '2'
    issue.receipts.retryEpoch = '4'
    beginAdminIssueGeneration(issue, '2026-10-04T12:30:00.000Z')
    expect(issue.generation).toBe(2)
    expect(issue.receipts.layoutFollowUpGenerations).toBe('2')
    expect(issue.receipts.retryEpoch).toBe('4')
  })
})
