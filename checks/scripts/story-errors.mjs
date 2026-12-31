import { isStoryFile } from './story-files.mjs';

const TYPE_ERROR_LINE = /^(\S.*?)\(\d+,\d+\): error TS\d+/;

function typeErrorFiles(output) {
  return output
    .split('\n')
    .map((line) => line.match(TYPE_ERROR_LINE)?.[1])
    .filter(Boolean);
}

export function hasOnlyStoryErrors(output) {
  const errorFiles = typeErrorFiles(output);

  return errorFiles.length > 0 && errorFiles.every(isStoryFile);
}

export function hasOnlyErrorsOutside(output, guardedFiles) {
  const errorFiles = typeErrorFiles(output);

  return errorFiles.length > 0 && !errorFiles.some((file) => guardedFiles.includes(file));
}
