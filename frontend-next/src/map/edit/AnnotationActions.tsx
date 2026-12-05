import { useMapAnnotationsMutation, useMapAnnotationsPropertiesQuery } from "@api/hooks";
import { ValetudoMapAnnotationType } from "@api/types";
import ClientStructure from "@classic/map/structures/client_structures/ClientStructure";
import React from "react";
import { annotationsPayload, Converter, payloadKey, StructureKind } from "./editStructures";
import { StructureActions, StructureEditingProps } from "./StructureActions";

export interface AnnotationActionsProps extends Omit<StructureEditingProps, "count"> {
    structures: ClientStructure[];
    toCm: Converter;
    /** Receives the payload key of what was saved */
    onSaved: (key: string) => void;
}

const ANNOTATION_BUTTONS: Array<{ type: ValetudoMapAnnotationType, kind: StructureKind, label: string }> = [
    {type: ValetudoMapAnnotationType.Threshold, kind: "threshold", label: "Add threshold"},
    {type: ValetudoMapAnnotationType.Curtain, kind: "curtain", label: "Add curtain"},
    {type: ValetudoMapAnnotationType.Ramp, kind: "ramp", label: "Add ramp"},
];

export const AnnotationActions = ({structures, toCm, onSaved, ...rest}: AnnotationActionsProps): React.ReactElement => {
    const {data: properties, status, refetch} = useMapAnnotationsPropertiesQuery();
    const savingKey = React.useRef("");
    const {mutate: save, isPending: saving} = useMapAnnotationsMutation({
        onSuccess: () => {
            onSaved(savingKey.current);
        },
    });

    const supported = properties?.supportedAnnotationTypes ?? [];

    return (
        <StructureActions
            {...rest}
            noun="annotations"
            count={structures.length}
            propertiesState={status}
            onRetryProperties={() => {
                void refetch();
            }}
            addButtons={ANNOTATION_BUTTONS.filter(button => supported.includes(button.type))}
            saving={saving}
            onSave={() => {
                savingKey.current = payloadKey("annotations", structures, toCm);
                save(annotationsPayload(structures, toCm));
            }}
        />
    );
};
