// Port from: trove_v1/src/vs/workbench/contrib/trove/common/toolsServiceTypes.ts
// Changes: URI → string path, MCP response types inlined
export const approvalTypeOfBuiltinToolName = {
    create_file_or_folder: 'edits',
    delete_file_or_folder: 'edits',
    rewrite_file: 'edits',
    edit_file: 'edits',
    run_command: 'terminal',
    run_persistent_command: 'terminal',
    open_persistent_terminal: 'terminal',
    kill_persistent_terminal: 'terminal',
};
/** @deprecated Use approvalTypeOfBuiltinToolName */
export const approvalTypeOfTool = approvalTypeOfBuiltinToolName;
export const toolApprovalTypes = new Set([
    ...Object.values(approvalTypeOfBuiltinToolName),
    'MCP tools',
]);
//# sourceMappingURL=tools-types.js.map