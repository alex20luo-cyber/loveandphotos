import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Grid,
  Box,
  Button,
  Chip,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Checkbox,
  FormControlLabel,
  FormGroup,
  Alert,
  CircularProgress,
  Divider,
} from '@mui/material';
import {
  CheckCircle as CheckIcon,
  Add as AddIcon,
  Event as EventIcon,
  AccessTime as TimeIcon,
  AttachMoney as MoneyIcon,
  Person as PersonIcon,
  LocationOn as LocationIcon,
} from '@mui/icons-material';
import eventService, { EventTemplate } from '../../services/eventService';

interface EventTemplatesProps {
  onTemplateSelect?: (template: EventTemplate) => void;
}

interface TemplateSelection {
  templateId: string;
  clientId: string;
  talentId: string;
  eventDate: string;
  location: string;
  customizations: {
    addons: string[];
    durationHours?: number;
  };
}

const EventTemplates: React.FC<EventTemplatesProps> = ({ onTemplateSelect }) => {
  const [templates, setTemplates] = useState<EventTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<EventTemplate | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [selection, setSelection] = useState<TemplateSelection>({
    templateId: '',
    clientId: '',
    talentId: '',
    eventDate: '',
    location: '',
    customizations: {
      addons: [],
      durationHours: undefined,
    },
  });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await eventService.getEventTemplates();
      setTemplates(data.templates);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch templates');
    } finally {
      setLoading(false);
    }
  };

  const handleTemplateClick = (template: EventTemplate) => {
    setSelectedTemplate(template);
    setSelection(prev => ({
      ...prev,
      templateId: template.id,
      durationHours: template.duration_hours,
    }));
    setCreateDialogOpen(true);
  };

  const handleCreateEvent = async () => {
    if (!selectedTemplate) return;

    try {
      setCreating(true);
      await eventService.createEventFromTemplate(selection);
      setCreateDialogOpen(false);
      setSelectedTemplate(null);
      setSelection({
        templateId: '',
        clientId: '',
        talentId: '',
        eventDate: '',
        location: '',
        customizations: {
          addons: [],
          durationHours: undefined,
        },
      });
      // Show success message or redirect
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create event');
    } finally {
      setCreating(false);
    }
  };

  const calculateTotalPrice = (template: EventTemplate, customizations: TemplateSelection['customizations']) => {
    let total = template.base_price;
    
    customizations.addons.forEach(addonName => {
      const addon = template.addons.find(a => a.name === addonName);
      if (addon) {
        total += addon.price;
      }
    });

    // Calculate extra hours cost
    if (customizations.durationHours && customizations.durationHours > template.duration_hours) {
      const extraHours = customizations.durationHours - template.duration_hours;
      const extraHourAddon = template.addons.find(a => a.name === 'Extra Hour');
      if (extraHourAddon) {
        total += extraHourAddon.price * extraHours;
      }
    }

    return total;
  };

  const formatCurrency = (amount: number) => {
    return `$${amount.toFixed(2)}`;
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Event Templates
      </Typography>
      
      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Grid container spacing={3}>
        {templates.map((template) => (
          <Grid item xs={12} md={6} lg={4} key={template.id}>
            <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <CardContent sx={{ flexGrow: 1 }}>
                <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={2}>
                  <Typography variant="h6">{template.name}</Typography>
                  <Chip label={template.event_type} color="primary" size="small" />
                </Box>

                <Box display="flex" alignItems="center" gap={2} mb={2}>
                  <Box display="flex" alignItems="center" gap={0.5}>
                    <TimeIcon fontSize="small" color="action" />
                    <Typography variant="body2">{template.duration_hours}h</Typography>
                  </Box>
                  <Box display="flex" alignItems="center" gap={0.5}>
                    <MoneyIcon fontSize="small" color="action" />
                    <Typography variant="body2">{formatCurrency(template.base_price)}</Typography>
                  </Box>
                </Box>

                <Typography variant="subtitle2" gutterBottom>
                  Includes:
                </Typography>
                <List dense>
                  {template.includes.map((item, index) => (
                    <ListItem key={index} sx={{ py: 0.25 }}>
                      <ListItemIcon sx={{ minWidth: 24 }}>
                        <CheckIcon fontSize="small" color="success" />
                      </ListItemIcon>
                      <ListItemText 
                        primary={item}
                        primaryTypographyProps={{ variant: 'body2' }}
                      />
                    </ListItem>
                  ))}
                </List>

                {template.addons.length > 0 && (
                  <>
                    <Divider sx={{ my: 2 }} />
                    <Typography variant="subtitle2" gutterBottom>
                      Available Add-ons:
                    </Typography>
                    <List dense>
                      {template.addons.map((addon, index) => (
                        <ListItem key={index} sx={{ py: 0.25 }}>
                          <ListItemText 
                            primary={`${addon.name} - ${formatCurrency(addon.price)}`}
                            primaryTypographyProps={{ variant: 'body2' }}
                          />
                        </ListItem>
                      ))}
                    </List>
                  </>
                )}
              </CardContent>

              <Box sx={{ p: 2, pt: 0 }}>
                <Button
                  variant="contained"
                  fullWidth
                  startIcon={<AddIcon />}
                  onClick={() => handleTemplateClick(template)}
                >
                  Create Event
                </Button>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Create Event Dialog */}
      <Dialog open={createDialogOpen} onClose={() => setCreateDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Create Event from Template</DialogTitle>
        <DialogContent>
          {selectedTemplate && (
            <Box>
              <Typography variant="h6" gutterBottom>
                {selectedTemplate.name}
              </Typography>
              
              <Grid container spacing={2} sx={{ mt: 1 }}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Client ID"
                    value={selection.clientId}
                    onChange={(e) => setSelection(prev => ({ ...prev, clientId: e.target.value }))}
                    required
                  />
                </Grid>
                
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Talent ID"
                    value={selection.talentId}
                    onChange={(e) => setSelection(prev => ({ ...prev, talentId: e.target.value }))}
                    required
                  />
                </Grid>
                
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Event Date"
                    type="date"
                    value={selection.eventDate}
                    onChange={(e) => setSelection(prev => ({ ...prev, eventDate: e.target.value }))}
                    InputLabelProps={{ shrink: true }}
                    required
                  />
                </Grid>
                
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Location"
                    value={selection.location}
                    onChange={(e) => setSelection(prev => ({ ...prev, location: e.target.value }))}
                    required
                  />
                </Grid>

                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Duration (hours)"
                    type="number"
                    value={selection.customizations.durationHours || selectedTemplate.duration_hours}
                    onChange={(e) => setSelection(prev => ({
                      ...prev,
                      customizations: {
                        ...prev.customizations,
                        durationHours: parseInt(e.target.value) || selectedTemplate.duration_hours,
                      }
                    }))}
                    inputProps={{ min: 1 }}
                  />
                </Grid>

                {selectedTemplate.addons.length > 0 && (
                  <Grid item xs={12}>
                    <Typography variant="subtitle2" gutterBottom>
                      Select Add-ons:
                    </Typography>
                    <FormGroup>
                      {selectedTemplate.addons.map((addon, index) => (
                        <FormControlLabel
                          key={index}
                          control={
                            <Checkbox
                              checked={selection.customizations.addons.includes(addon.name)}
                              onChange={(e) => {
                                const newAddons = e.target.checked
                                  ? [...selection.customizations.addons, addon.name]
                                  : selection.customizations.addons.filter(name => name !== addon.name);
                                setSelection(prev => ({
                                  ...prev,
                                  customizations: {
                                    ...prev.customizations,
                                    addons: newAddons,
                                  }
                                }));
                              }}
                            />
                          }
                          label={`${addon.name} - ${formatCurrency(addon.price)}`}
                        />
                      ))}
                    </FormGroup>
                  </Grid>
                )}

                <Grid item xs={12}>
                  <Divider sx={{ my: 2 }} />
                  <Box display="flex" justifyContent="space-between" alignItems="center">
                    <Typography variant="h6">Total Price:</Typography>
                    <Typography variant="h6" color="primary">
                      {formatCurrency(calculateTotalPrice(selectedTemplate, selection.customizations))}
                    </Typography>
                  </Box>
                </Grid>
              </Grid>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleCreateEvent}
            disabled={creating || !selection.clientId || !selection.talentId || !selection.eventDate || !selection.location}
          >
            {creating ? <CircularProgress size={24} /> : 'Create Event'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default EventTemplates;
