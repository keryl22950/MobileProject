import React from 'react';
import BottomSheet from './BottomSheet';
import Button from './Button';

function Actions({ actions, dismiss }) {
  return (
    <>
      {actions.map(({ label, icon, destructive, onPress }) => (
        <Button
          key={label}
          label={label}
          icon={icon}
          variant={destructive ? 'danger' : 'quiet'}
          align="start"
          compact
          onPress={() => dismiss(onPress)}
        />
      ))}
      <Button label="Fermer" variant="secondary" compact onPress={() => dismiss()} />
    </>
  );
}

export default function ActionMenu({ title, actions, onClose }) {
  return <BottomSheet title={title} content={Actions} contentProps={{ actions }} onClose={onClose} />;
}
