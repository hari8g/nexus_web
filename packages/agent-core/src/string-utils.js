export const removeAnsiEscapeCodes = (str) => {
    // eslint-disable-next-line no-control-regex
    return str.replace(/\u001b\[[0-9;]*m/g, '');
};
//# sourceMappingURL=string-utils.js.map