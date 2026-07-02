import { CommandEntry } from '@nexus/shared-types';
export type DetectedCommands = {
    buildCommands: CommandEntry[];
    startCommands: CommandEntry[];
    testCommands: CommandEntry[];
    lintCommands: CommandEntry[];
    typecheckCommands: CommandEntry[];
};
export declare const detectCommands: (workspaceRoot: string) => DetectedCommands;
//# sourceMappingURL=command-detector.d.ts.map