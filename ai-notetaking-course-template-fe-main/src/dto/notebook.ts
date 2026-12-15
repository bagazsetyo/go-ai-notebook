export interface GetAllNotebookResponse {
    id: string;
    name: string;
    parent_id: string | null;
    created_at: string;
    updated_at: string | null;
    notes: GetAllNotebookResponseNote[] | null;
}

export interface GetAllNotebookResponseNote {
    id: string;
    title: string;
    content: string;
    created_at: string;
    updated_at: string | null;
}

export interface CreateNotebookRequest {
    name: string;
    parent_id: string | null;
}

export interface CreateNotebookResponse {
    id: string;
}

export interface UpdateNotebookRequest {
    name: string;
}

export interface UpdateNotebookResponse {
    id: string;
}

export interface MoveNotebookRequest {
    parent_id: string | null;
}

export interface MoveNotebookResponse {
    id: string;
}
