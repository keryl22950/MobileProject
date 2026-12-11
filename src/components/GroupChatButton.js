import React from 'react';
import Button from './Button';

export default function GroupChatButton({ navigation, groupId }) {
  return (
    <Button
      label="Discussion du groupe"
      icon="chatbubbles-outline"
      variant="secondary"
      compact
      align="start"
      onPress={() => navigation.push('Group', { groupId, section: 'chat' })}
    />
  );
}
