import type { RawMapData, RawMapDataMetaData } from "@api/RawMapData";

// The backend sets this flag on its placeholder map, but the shared type does not declare it
type MetaDataWithDefaultFlag = RawMapDataMetaData & { defaultMap?: boolean };

export const isPlaceholderMap = (rawMap: RawMapData): boolean => {
    return (rawMap.metaData as MetaDataWithDefaultFlag).defaultMap === true;
};
