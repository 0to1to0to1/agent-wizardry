const TYPESCRIPT_EXTENSIONS = '{ts,tsx}';

export const toGlobs = (folders, extensions = TYPESCRIPT_EXTENSIONS) => folders.map((folder) => `${folder}/**/*.${extensions}`);

export const isInsideFolders = (file, folders) => folders.some((folder) => file.startsWith(`${folder}/`));
