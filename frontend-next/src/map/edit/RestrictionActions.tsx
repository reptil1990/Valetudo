import { useCombinedVirtualRestrictionsMutation, useCombinedVirtualRestrictionsPropertiesQuery } from "@api/hooks";
import { ValetudoRestrictedZoneType } from "@api/types";
import ClientStructure from "@classic/map/structures/client_structures/ClientStructure";
import React from "react";
import { Converter, payloadKey, restrictionsPayload, StructureKind } from "./editStructures";
import { StructureActions, StructureEditingProps } from "./StructureActions";

export interface RestrictionActionsProps extends Omit<StructureEditingProps, "count"> {
    structures: ClientStructure[];
    toCm: Converter;
    /** Receives the payload key of what was saved */
    onSaved: (key: string) => void;
}

export const RestrictionActions = ({structures, toCm, onSaved, ...rest}: RestrictionActionsProps): React.ReactElement => {
    const {data: properties, status, refetch} = useCombinedVirtualRestrictionsPropertiesQuery();
    const savingKey = React.useRef("");
    const {mutate: save, isPending: saving} = useCombinedVirtualRestrictionsMutation({
        onSuccess: () => {
            onSaved(savingKey.current);
        },
    });

    const zoneTypes = properties?.supportedRestrictedZoneTypes ?? [];
    const addButtons: Array<{ kind: StructureKind, label: string }> = [{kind: "wall", label: "Add wall"}];
    if (zoneTypes.includes(ValetudoRestrictedZoneType.Regular)) {
        addButtons.push({kind: "noGo", label: "Add no-go zone"});
    }
    if (zoneTypes.includes(ValetudoRestrictedZoneType.Mop)) {
        addButtons.push({kind: "noMop", label: "Add no-mop zone"});
    }

    return (
        <StructureActions
            {...rest}
            noun="restrictions"
            count={structures.length}
            propertiesState={status}
            onRetryProperties={() => {
                void refetch();
            }}
            addButtons={addButtons}
            saving={saving}
            onSave={() => {
                savingKey.current = payloadKey("restrictions", structures, toCm);
                save(restrictionsPayload(structures, toCm));
            }}
        />
    );
};
