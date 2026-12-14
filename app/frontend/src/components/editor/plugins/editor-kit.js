'use client';

import { BasicNodesKit } from './basic-nodes-kit';
import { LinkKit } from './link-kit';
import { ListKit } from './list-kit';

export const EditorKit = [...BasicNodesKit, ...ListKit, ...LinkKit];
