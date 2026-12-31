import React from 'react';

import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';

export default class MySelect extends React.PureComponent<{
  label?: string;
  className?: string;
  value: string | number | (string | number)[];
  variant?: 'outlined' | 'standard' | 'filled';
  disabled?: boolean;
  multiple?: boolean;
  data: { id: string | number; name: string }[];
  func: React.ComponentProps<typeof Select>['onChange'];
}> {
  render() {
    return (
      <FormControl fullWidth variant="outlined" size="small">
        <InputLabel>{this.props.label}</InputLabel>
        <Select<unknown>
          MenuProps={{
            className: this.props.className + '_menu',
          }}
          value={this.props.value}
          label={this.props.label}
          style={{ width: '100%', zIndex: 3 }}
          variant={this.props.variant ? this.props.variant : 'outlined'}
          disabled={this.props.disabled ?? false}
          onChange={this.props.func}
          multiple={this.props.multiple ?? false}
        >
          {this.props.data.map((item) => (
            <MenuItem key={item.id} value={item.id}>
              {item.name}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
    );
  }
}
