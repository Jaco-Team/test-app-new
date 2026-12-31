import React from 'react';

import FormGroup from '@mui/material/FormGroup';
import FormControlLabel from '@mui/material/FormControlLabel';
import Checkbox from '@mui/material/Checkbox';

export default class MyCheckBox extends React.PureComponent<{
  label: React.ReactNode;
  value: boolean;
  style?: React.CSSProperties;
  disabled?: boolean;
  func?: React.ChangeEventHandler<HTMLInputElement>;
}> {
  render() {
    return (
      <FormGroup row style={this.props.style ? this.props.style : {}}>
        <FormControlLabel
          control={
            <Checkbox
              disabled={Boolean(this.props.disabled)}
              checked={this.props.value}
              onChange={this.props.func}
              color="primary"
            />
          }
          label={this.props.label}
        />
      </FormGroup>
    );
  }
}
